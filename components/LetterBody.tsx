"use client";

import type { ChatMessage, Letter, LetterLine, Period } from "@/lib/types";

interface Props {
  letter: Letter;
  period: Period;
  messages: ChatMessage[];
  selectedLineId: string | null;
  onSelectLine: (lineId: string | null) => void;
  showSources: boolean;
  focusChoice: string | null;
  onChooseFocus: (lineId: string) => void;
}

const BREAKS_WEEKLY: Array<{ before: LetterLine["section"]; label: string }> = [
  { before: "helpful", label: "One thing that helped" },
  { before: "step", label: "If it fits" },
];

const BREAKS_MONTHLY: Array<{ before: LetterLine["section"]; label: string }> = [
  { before: "faded", label: "What faded" },
  { before: "helpful", label: "What seemed to help" },
  { before: "reflection", label: "A question to sit with" },
  { before: "focus", label: "Choose what comes next" },
];

const STRUCTURAL = new Set(["greeting", "closing"]);

export function LetterBody({
  letter,
  period,
  messages,
  selectedLineId,
  onSelectLine,
  showSources,
  focusChoice,
  onChooseFocus,
}: Props) {
  const byId = new Map(messages.map((m) => [m.id, m]));
  const breaks = period === "monthly" ? BREAKS_MONTHLY : BREAKS_WEEKLY;
  const seenBreaks = new Set<string>();

  return (
    <div className="letter">
      {letter.lines.map((line) => {
        const breakConfig = breaks.find(
          (b) => b.before === line.section && !seenBreaks.has(b.label)
        );
        let breakEl = null;
        if (breakConfig) {
          seenBreaks.add(breakConfig.label);
          breakEl = (
            <div className="letter-section-break" key={`break-${breakConfig.label}`}>
              <span>{breakConfig.label}</span>
            </div>
          );
        }

        const substantive = !STRUCTURAL.has(line.section);
        const isFocusChoice = line.section === "focus" && !line.text.endsWith(":");
        const isSelected = selectedLineId === line.id;
        const isFocusIntro = line.section === "focus" && line.text.endsWith(":");
        const classes = [
          "letter-line",
          `letter-line--${line.section}`,
          isFocusIntro ? "letter-line--focus-intro" : "",
          isSelected ? "letter-line--selected" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <div key={line.id}>
            {breakEl}
            {isFocusChoice ? (
              <button
                type="button"
                className={`choice-btn choice-btn--focus ${isSelected ? "letter-line--selected" : ""}`}
                style={{ display: "block", width: "100%", textAlign: "left", marginBottom: 10, borderRadius: 9 }}
                aria-pressed={focusChoice === line.id}
                onClick={() => {
                  onSelectLine(line.id);
                  onChooseFocus(line.id);
                }}
              >
                {focusChoice === line.id ? "✓ " : "○ "}
                {line.text}
              </button>
            ) : substantive ? (
              <p
                className={classes}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                title="Select to see the exact chat messages behind this line"
                onClick={() => onSelectLine(isSelected ? null : line.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectLine(isSelected ? null : line.id);
                  }
                }}
              >
                {line.text}
              </p>
            ) : (
              <p className={classes}>{line.text}</p>
            )}

            {showSources && substantive && line.sourceMessageIds.length > 0 && (
              <div className="source-chips">
                {line.sourceMessageIds.map((id) => {
                  const msg = byId.get(id);
                  return (
                    <button
                      type="button"
                      key={id}
                      className="source-chip"
                      title={id}
                      onClick={() => onSelectLine(line.id)}
                    >
                      {msg ? `${msg.day} · ${msg.time}` : id}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
