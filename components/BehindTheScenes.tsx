"use client";

import { SECTION_LABELS } from "@/components/ui";
import type { ChatMessage, ReportTrace } from "@/lib/types";
import type { FeedbackValue } from "@/components/PhoneView";

interface Props {
  trace: ReportTrace | null;
  loading: boolean;
  messages: ChatMessage[];
  activeLineId: string | null;
  onSelectLine: (lineId: string | null) => void;
  feedback: FeedbackValue | null;
  onResetExclusions: () => void;
  onFocusMessage: (id: string) => void;
}

export function BehindTheScenes({
  trace,
  loading,
  messages,
  activeLineId,
  onSelectLine,
  feedback,
  onResetExclusions,
  onFocusMessage,
}: Props) {
  const byId = new Map(messages.map((m) => [m.id, m]));

  const renderMessage = (id: string, sensitive = false) => {
    const msg = byId.get(id);
    if (!msg) return <div className="id-chip" key={id}>{id} (not in current chat)</div>;
    return (
      <div className="evidence-card" key={id} style={{ marginBottom: 6, padding: "9px 11px" }}>
        <div className="msg__head">
          <span className="msg__meta">
            {msg.day} · {msg.time} · {msg.sender}
            {sensitive ? " · sensitive" : ""}
          </span>
          <button
            type="button"
            className="id-chip id-chip--button"
            title="Highlight in chat editor"
            onClick={() => onFocusMessage(id)}
          >
            {msg.id}
          </button>
        </div>
        <p className="msg__text">{msg.text}</p>
      </div>
    );
  };

  const safetyTriggered = trace?.safety.status === "flag";
  const extraction = trace?.extraction;
  const letter = trace?.letter;

  const step1State = safetyTriggered ? "stopped" : "ok";
  const step2State = safetyTriggered || trace?.tooLittleData ? "stopped" : "ok";
  const step3State = !letter ? "stopped" : "ok";
  const step4State = !trace?.validator.attempts ? "stopped" : trace.validator.passed ? "ok" : "stopped";

  return (
    <div className="panel">
      <div className="panel-head">
        <div className="panel-title">
          <h2>Behind the scenes</h2>
          <p>Pipeline trace, sources, and validator decisions</p>
        </div>
        <span className="pill pill--clay">Reviewer only</span>
      </div>
      <div className="panel-body">
        {loading && !trace ? (
          <p className="loading-note">Running pipeline…</p>
        ) : !trace ? (
          <p className="loading-note">No trace yet.</p>
        ) : (
          <>
            <div className="pipeline-steps">
              <div className={`step-card step-card--${step1State}`}>
                <div className="step-card__num">01 · FIRST</div>
                <div className="step-card__name">Safety check</div>
                <div className="step-card__status">
                  {safetyTriggered
                    ? `${trace.safety.signals.length} signal(s) · no AI recap`
                    : `Clear · ${trace.safety.checkedMessageIds.length} user msgs`}
                </div>
              </div>
              <div className={`step-card step-card--${step2State}`}>
                <div className="step-card__num">02 · JSON</div>
                <div className="step-card__name">Extract themes</div>
                <div className="step-card__status">
                  {safetyTriggered
                    ? "Stopped by safety gate"
                    : trace.tooLittleData
                      ? "Stopped · too little data"
                      : `${extraction?.themes.length ?? 0} themes · ${extraction?.helpful.length ?? 0} helpful`}
                </div>
              </div>
              <div className={`step-card step-card--${step3State}`}>
                <div className="step-card__num">03 · LETTER</div>
                <div className="step-card__name">Write letter</div>
                <div className="step-card__status">
                  {!letter
                    ? "Not generated"
                    : trace.mode === "llm"
                      ? "From extraction JSON only"
                      : "Pre-generated / offline sample"}
                </div>
              </div>
              <div className={`step-card step-card--${step4State}`}>
                <div className="step-card__num">04 · GATE</div>
                <div className="step-card__name">Validate</div>
                <div className="step-card__status">
                  {trace.validator.attempts === 0
                    ? "Not run (no LLM letter)"
                    : trace.validator.passed
                      ? `Passed · ${trace.validator.attempts} attempt(s)`
                      : `${trace.validator.issues.length} issue(s)`}
                </div>
              </div>
            </div>

            {/* 1. Safety */}
            <section className="bts-section">
              <div className="bts-heading">
                <h3>1 · Safety check result</h3>
                <span className={`pill ${safetyTriggered ? "pill--clay" : "pill--sage"}`}>
                  {safetyTriggered ? "Flagged" : "Clear"}
                </span>
              </div>
              <dl className="kv">
                <dt>Order</dt>
                <dd>Runs before any LLM call; only user messages are checked.</dd>
                <dt>Messages checked</dt>
                <dd>{trace.safety.checkedMessageIds.length} user messages</dd>
              </dl>
              {safetyTriggered && (
                <>
                  <p className="sensitive-note" style={{ marginTop: 12 }}>
                    Sensitive sample text below — reviewer workspace only. These exact messages
                    triggered the check-in; none of them appear in the user-facing card.
                  </p>
                  {trace.safety.signals.map((signal, i) => (
                    <div className="signal-card" key={`${signal.messageId}-${i}`}>
                      <div className="signal-card__meta">
                        <span className="pill pill--clay">{signal.severity}</span>
                        <span>{signal.category.replace(/_/g, " ")}</span>
                        <span className="signal-card__phrase">“{signal.matchedPhrase}”</span>
                      </div>
                      {renderMessage(signal.messageId, true)}
                    </div>
                  ))}
                </>
              )}
            </section>

            {/* 2. Extraction */}
            <section className="bts-section">
              <div className="bts-heading">
                <h3>2 · Extracted themes &amp; helpful things</h3>
                <span className="pill pill--neutral">
                  {extraction ? "JSON with source IDs" : "Not generated"}
                </span>
              </div>
              {!extraction ? (
                <p className="control-note" style={{ margin: 0 }}>
                  {safetyTriggered
                    ? "No extraction ran. Risk signals short-circuited the pipeline before any AI recap."
                    : "No insights were extracted because there was too little chat data."}
                </p>
              ) : (
                <>
                  <p className="eyebrow">Themes · {extraction.period === "monthly" ? "kept coming up" : "this week"}</p>
                  {extraction.themes.map((item) => (
                    <div className="evidence-card" key={item.key}>
                      <p className="evidence-card__title">{item.label}</p>
                      <p className="evidence-card__summary">{item.summary}</p>
                      <div className="id-row">
                        {item.sourceMessageIds.map((id) => (
                          <span className="id-chip" key={id}>{id}</span>
                        ))}
                      </div>
                    </div>
                  ))}

                  {extraction.faded && extraction.faded.length > 0 && (
                    <>
                      <p className="eyebrow" style={{ marginTop: 16 }}>What faded</p>
                      {extraction.faded.map((item) => (
                        <div className="evidence-card" key={item.key}>
                          <p className="evidence-card__title">{item.label}</p>
                          <p className="evidence-card__summary">{item.summary}</p>
                          <div className="id-row">
                            {item.sourceMessageIds.map((id) => (
                              <span className="id-chip" key={id}>{id}</span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </>
                  )}

                  <p className="eyebrow" style={{ marginTop: 16 }}>Helpful things (only if user said so)</p>
                  {extraction.helpful.length === 0 ? (
                    <p className="control-note" style={{ margin: 0 }}>None stated — nothing invented.</p>
                  ) : (
                    extraction.helpful.map((item) => (
                      <div className="evidence-card" key={item.key}>
                        <p className="evidence-card__title">{item.label}</p>
                        <p className="evidence-card__summary">{item.summary}</p>
                        <div className="id-row">
                          {item.sourceMessageIds.map((id) => (
                            <span className="id-chip" key={id}>{id}</span>
                          ))}
                        </div>
                      </div>
                    ))
                  )}

                  <details className="json-box" style={{ marginTop: 14 }}>
                    <summary>Raw extraction JSON</summary>
                    <pre>{JSON.stringify(extraction, null, 2)}</pre>
                  </details>
                </>
              )}
            </section>

            {/* 3. Letter construction */}
            <section className="bts-section">
              <div className="bts-heading">
                <h3>3 · Letter written from JSON</h3>
                <span className="pill pill--neutral">
                  {letter ? `${letter.lines.length} lines` : "Not generated"}
                </span>
              </div>
              <dl className="kv">
                <dt>Input</dt>
                <dd>
                  {safetyTriggered || trace.tooLittleData
                    ? "Not applicable — no LLM letter was written."
                    : "Extraction JSON only, never raw chat messages."}
                </dd>
                <dt>Source</dt>
                <dd>{letter ? (trace.mode === "llm" ? "Live LLM draft" : "Pre-generated / offline sample") : "—"}</dd>
              </dl>
            </section>

            {/* 4. Validator */}
            <section className="bts-section">
              <div className="bts-heading">
                <h3>4 · Validator result</h3>
                <span
                  className={`pill ${
                    trace.validator.fallbackUsed || !trace.validator.passed
                      ? "pill--clay"
                      : "pill--sage"
                  }`}
                >
                  {trace.validator.attempts === 0
                    ? "Not run"
                    : trace.validator.fallbackUsed
                      ? "Fallback"
                      : trace.validator.passed
                        ? "Passed"
                        : "Blocked"}
                </span>
              </div>
              <dl className="kv">
                <dt>Mechanical</dt>
                <dd>
                  No diagnosis words · no scores or streaks · no day-by-day recap · weekly ≤120
                  words · every line has a source · no dangling IDs · no verbatim raw quotes
                </dd>
                <dt>Plain-language</dt>
                <dd>
                  Independent LLM check of whether each line is actually supported by its exact
                  cited messages (not just that IDs exist)
                </dd>
                <dt>Attempts</dt>
                <dd>{trace.validator.attempts}</dd>
                {trace.validator.fallbackReason && (
                  <>
                    <dt>Fallback</dt>
                    <dd>{trace.validator.fallbackReason}</dd>
                  </>
                )}
              </dl>

              {trace.validator.issues.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  {trace.validator.issues.map((issue, i) => (
                    <div className="signal-card" key={i}>
                      <strong>{issue.rule.replace(/_/g, " ")}</strong> — {issue.detail}
                    </div>
                  ))}
                </div>
              )}

              {trace.validator.supportCheck && (
                <div style={{ marginTop: 14 }}>
                  <p className="eyebrow">Plain-language support verdicts</p>
                  <dl className="kv">
                    <dt>Method</dt>
                    <dd>
                      {trace.validator.supportCheck.method === "llm"
                        ? "Second LLM call — each line vs. its cited messages only"
                        : trace.validator.supportCheck.method === "error"
                          ? "LLM check failed"
                          : "Not available in this mode"}
                    </dd>
                  </dl>
                  {trace.validator.supportCheck.note && (
                    <p className="control-note" style={{ marginTop: 8 }}>
                      {trace.validator.supportCheck.note}
                    </p>
                  )}
                  {trace.validator.supportCheck.results.length > 0 && (
                    <div style={{ marginTop: 10 }}>
                      {trace.validator.supportCheck.results.map((result) => (
                        <div className="evidence-card" key={result.lineId}>
                          <div className="bts-heading" style={{ marginBottom: 4 }}>
                            <span className="msg__meta">{result.lineId}</span>
                            <span
                              className={`pill ${result.supported ? "pill--sage" : "pill--clay"}`}
                            >
                              {result.supported ? "Supported" : "Unsupported"}
                            </span>
                          </div>
                          <p className="evidence-card__summary" style={{ margin: 0 }}>
                            {result.reason}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* 4. Exact messages behind every line */}
            <section className="bts-section">
              <div className="bts-heading">
                <h3>Exact messages behind every line</h3>
                {activeLineId && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => onSelectLine(null)}
                  >
                    Clear selection
                  </button>
                )}
              </div>

              {safetyTriggered ? (
                <>
                  <p className="control-note" style={{ marginTop: 0 }}>
                    No letter lines were written. Shown above are the exact messages that triggered
                    the safety gate and the fixed check-in card.
                  </p>
                  {trace.checkIn && (
                    <div className="evidence-card">
                      <p className="evidence-card__title">Fixed check-in · {trace.checkIn.helplineName} {trace.checkIn.helplineNumber}</p>
                      <p className="evidence-card__summary">{trace.checkIn.body}</p>
                    </div>
                  )}
                </>
              ) : !letter ? (
                <p className="control-note" style={{ margin: 0 }}>
                  No letter was generated due to too little data.
                </p>
              ) : (
                letter.lines.map((line) => {
                  if (!line.sourceMessageIds.length) return null;
                  const active = activeLineId === line.id;
                  return (
                    <div
                      className={`line-source-card ${active ? "line-source-card--active" : ""}`}
                      key={line.id}
                    >
                      <button
                        type="button"
                        className="line-source-card__letter"
                        onClick={() => onSelectLine(active ? null : line.id)}
                        aria-expanded={active}
                      >
                        <span className="line-source-card__section">
                          {SECTION_LABELS[line.section]} · {line.sourceMessageIds.length} source(s)
                          {line.topicKey ? ` · ${line.topicKey}` : ""}
                        </span>
                        {line.text}
                      </button>
                      {active && (
                        <div className="line-source-card__msgs">
                          <div className="line-source-card__msgs-label">
                            Exact chat messages behind this line
                          </div>
                          {line.sourceMessageIds.map((id) => renderMessage(id))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              {letter && !activeLineId && (
                <p className="phone-caption" style={{ textAlign: "left", marginTop: 6 }}>
                  Select any line to see the exact chat messages behind it.
                </p>
              )}
            </section>

            {/* Reviewer-visible user controls */}
            <section className="bts-section">
              <div className="bts-heading">
                <h3>Controls exercised</h3>
              </div>
              <dl className="kv">
                <dt>Feedback</dt>
                <dd>{feedback ? `"${feedback}"` : "Not answered yet"}</dd>
                <dt>Excluded topics</dt>
                <dd>
                  {trace.excludedTopics.length ? trace.excludedTopics.join(", ") : "None"}
                  {trace.excludedTopics.length > 0 && (
                    <>
                      {" · "}
                      <button type="button" className="text-button" onClick={onResetExclusions}>
                        Reset exclusions
                      </button>
                    </>
                  )}
                </dd>
                <dt>Generated at</dt>
                <dd>{new Date(trace.generatedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST</dd>
              </dl>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
