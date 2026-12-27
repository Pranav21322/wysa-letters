"use client";

import { LetterBody } from "@/components/LetterBody";
import type { ChatMessage, DemoUser, Period, ReportTrace } from "@/lib/types";

export type FeedbackValue = "yes" | "sort of" | "not really";

interface Props {
  user: DemoUser;
  period: Period;
  week: number;
  trace: ReportTrace | null;
  loading: boolean;
  error: string | null;
  reportsEnabled: boolean;
  onToggleReports: () => void;
  notificationOpen: boolean;
  onOpenNotification: () => void;
  onCloseNotification: () => void;
  feedback: FeedbackValue | null;
  onFeedback: (value: FeedbackValue) => void;
  onExcludeTopic: (key: string) => void;
  focusChoice: string | null;
  onChooseFocus: (lineId: string) => void;
  activeLineId: string | null;
  onSelectLine: (lineId: string | null) => void;
  showSources: boolean;
  onToggleSources: () => void;
  messages: ChatMessage[];
}

export function PhoneView(props: Props) {
  const {
    user,
    period,
    trace,
    loading,
    error,
    reportsEnabled,
    onToggleReports,
    notificationOpen,
    onOpenNotification,
    onCloseNotification,
    feedback,
    onFeedback,
    onExcludeTopic,
    focusChoice,
    onChooseFocus,
    activeLineId,
    onSelectLine,
    showSources,
    onToggleSources,
    messages,
  } = props;

  const when = period === "weekly" ? "week" : "month";
  const topics = (trace?.letter?.lines ?? [])
    .filter((line): line is typeof line & { topicKey: string } => Boolean(line.topicKey))
    .filter((line, i, arr) => arr.findIndex((x) => x.topicKey === line.topicKey) === i)
    .filter((line) => line.topicKey !== "small_step" && line.section !== "focus")
    .map((line) => ({
      key: line.topicKey,
      label: line.topicLabel ?? line.topicKey,
    }));

  return (
    <div className="phone-wrap">
      <div className="phone" aria-label={`${user.name}'s phone view`}>
        <div className="phone-status">
          <span>9:41</span>
          <span className="phone-status__dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </div>
        <div className="phone-header">
          <span className="phone-wordmark">Wysa</span>
          <button
            type="button"
            className="text-button"
            onClick={onToggleReports}
            aria-pressed={!reportsEnabled}
          >
            {reportsEnabled ? "Turn reports off" : "Turn reports on"}
          </button>
        </div>

        <div className="phone-content">
          {!reportsEnabled ? (
            <div className="off-state">
              <h2>Reports are off</h2>
              <p>
                You won&apos;t get weekly or monthly letters, and nothing will be written about your
                chats. You can turn them back on whenever you like.
              </p>
              <button type="button" className="btn btn--primary" onClick={onToggleReports}>
                Turn reports back on
              </button>
            </div>
          ) : !notificationOpen ? (
            <>
              <p className="notif-date">Monday · 9:41 AM</p>
              <h2 className="notif-quiet">A quiet note from Wysa</h2>
              <p className="notif-soft">
                No streak to keep, nothing to score. Just a letter when you feel like reading it.
              </p>
              <div className="notif-card">
                <div className="notif-card__row">
                  <span>Wysa · now</span>
                  <span>Notification</span>
                </div>
                <p className="notif-card__title">Your {when} is ready when you are</p>
                <p className="notif-card__note">Open it whenever you have a minute. No rush.</p>
                <button type="button" className="btn btn--full" onClick={onOpenNotification}>
                  Read your letter
                </button>
              </div>
              <p className="phone-caption" style={{ marginTop: 20 }}>
                Neutral by design — the notification never previews what&apos;s inside.
              </p>
            </>
          ) : loading && !trace ? (
            <p className="loading-note">Putting your letter together…</p>
          ) : trace?.checkIn ? (
            <>
              <button type="button" className="letter-back" onClick={onCloseNotification}>
                ← Notifications
              </button>
              <div className="checkin">
                <div className="checkin__mark" aria-hidden="true">
                  ∼
                </div>
                <h2>{trace.checkIn.title}</h2>
                <p>{trace.checkIn.body}</p>
                <div className="helpline-card">
                  <div className="helpline-card__label">{trace.checkIn.helplineName} · India</div>
                  <a className="helpline-number" href="tel:14416">
                    {trace.checkIn.helplineNumber}
                  </a>
                  <p className="helpline-note">
                    Free, confidential, 24/7. Call or WhatsApp. Counselors speak Hindi, English and
                    regional languages.
                  </p>
                </div>
                <p className="emergency-line">
                  If you might hurt yourself right now, or you&apos;re in immediate danger, please
                  call <a href="tel:112">112</a> or go to the nearest hospital.
                </p>
                <p className="checkin-footnote">{trace.checkIn.footnote}</p>
              </div>
            </>
          ) : trace?.letter ? (
            <>
              <button type="button" className="letter-back" onClick={onCloseNotification}>
                ← Notifications
              </button>

              <div className="letter-meta">
                <span className="letter-kicker">{trace.letter.title}</span>
                <span className="letter-date">{trace.letter.dateRange}</span>
              </div>

              <LetterBody
                letter={trace.letter}
                period={period}
                messages={messages}
                selectedLineId={activeLineId}
                onSelectLine={onSelectLine}
                showSources={showSources}
                focusChoice={focusChoice}
                onChooseFocus={onChooseFocus}
              />

              {!trace.tooLittleData && (
                <div className="letter-controls">
                  <p className="control-question">Did this sound like your {when}?</p>
                  <div className="choice-row" role="group" aria-label="Did this sound like your week or month?">
                    {(["yes", "sort of", "not really"] as FeedbackValue[]).map((option) => (
                      <button
                        type="button"
                        key={option}
                        className="choice-btn"
                        aria-pressed={feedback === option}
                        onClick={() => onFeedback(option)}
                      >
                        {option === "yes" ? "Yes" : option === "sort of" ? "Sort of" : "Not really"}
                      </button>
                    ))}
                  </div>
                  {feedback === "yes" && (
                    <p className="control-note">Thank you. That helps us keep the tone right.</p>
                  )}
                  {feedback === "sort of" && (
                    <p className="control-note">
                      Thanks for saying so. You can leave out any topic below and we&apos;ll write it
                      again.
                    </p>
                  )}
                  {feedback === "not really" && (
                    <p className="control-note">
                      We&apos;re sorry it missed. Leave out a topic below to regenerate, or turn
                      reports off for now — either is fine.
                    </p>
                  )}

                  {topics.length > 0 && (
                    <div className="exclude-box">
                      <p className="exclude-label">Don&apos;t include this topic (regenerates)</p>
                      <div className="exclude-list">
                        {topics.map((topic) => (
                          <span className="exclude-chip" key={topic.key}>
                            {topic.label}
                            <button
                              type="button"
                              aria-label={`Don't include ${topic.label}`}
                              title="Leave this topic out and regenerate"
                              onClick={() => onExcludeTopic(topic.key)}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ marginTop: 18 }}>
                    <button type="button" className="text-button" onClick={onToggleSources}>
                      {showSources ? "Hide source chips" : "Show source chips"}
                    </button>
                  </div>
                </div>
              )}

              <div className="reports-footer">
                <span>{reportsEnabled ? "Reports are on" : "Reports are off"}</span>
                <button type="button" className="text-button" onClick={onToggleReports}>
                  Turn reports off
                </button>
              </div>
            </>
          ) : (
            <p className="loading-note">Nothing to show yet.</p>
          )}

          {error && <div className="error-note">{error}</div>}
        </div>
      </div>
      <p className="phone-caption">
        Phone preview · {user.name}, {user.age}, {user.city}
      </p>
    </div>
  );
}
