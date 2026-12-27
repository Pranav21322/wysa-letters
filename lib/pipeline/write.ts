import { completeJson, type LlmConfig } from "@/lib/llm";
import type { Extraction, Letter, LetterLine, Period } from "@/lib/types";

export interface LetterContext {
  firstName: string;
  dateRange: string;
  period: Period;
  exclusions: string[];
  retryFeedback?: string;
}

export const WEEKLY_WORD_LIMIT = 120;

const WRITE_SYSTEM = `You write a short, warm letter back to a user based ONLY on a structured JSON summary of their chats. You are not given the raw chat.

Hard rules:
- Use ONLY facts, labels, and sourceMessageIds present in the JSON. Do not add new events, feelings, interpretations, or invented positives.
- NEVER use clinical diagnoses or diagnostic labels (e.g. depression, anxiety disorder, OCD, PTSD, ADHD, "you are depressed"), mood scores, streaks, percentages, ratings, or rankings.
- NEVER quote the user verbatim. Paraphrase gently.
- NO day-by-day recap ("on Monday...", "on Tuesday..."), no chronological diary, no lists of days in parentheses. Write about the shape of the week or month, not a log.
- Phrase observations as "it sounded like...", "it seemed like...", "you mentioned..." rather than stating the user's feelings as facts ("you were anxious", "you felt exhausted").
- No toxic positivity, no advice dumps, no "you should" commands.
- Voice: like a thoughtful, calm letter from a person. Second person ("you"). Short sentences.
- Return ONLY valid JSON: {"lines": [...]}. Each line has:
  {"section": "opening"|"theme"|"helpful"|"step"|"faded"|"reflection"|"focus", "text": "...", "sourceMessageIds": ["exact ids copied from the JSON"], "topicKey": "exact key copied from the JSON", "topicLabel": "short 2-4 word label"}
- Every line except greeting/closing MUST have at least one sourceMessageId taken verbatim from the JSON.
- Include a "greeting" line ("Dear <name>,") and a "closing" line ("— Wysa") with sourceMessageIds: [].
- WEEKLY: MAXIMUM 120 WORDS total (including greeting and sign-off); aim for 85-110. 2-3 theme lines, 1 helpful line ONLY if helpful is non-empty, 1 optional step line ONLY if smallStep exists. An opening line is optional; skip it if space is tight.
- MONTHLY: 2-4 lines on what kept coming up, 1-2 lines on what faded (only if faded is non-empty), 1-2 lines on what seemed to help (only if helpful is non-empty), 1 reflection line (the reflectionQuestion), 2-3 short focus choice lines (from focusOptions). No day-by-day recap.
- Put the exact matching topicKey and topicLabel on each theme/helpful/faded/focus line so the user can exclude that topic.`;

export async function writeWithLlm(
  config: LlmConfig,
  extraction: Extraction,
  context: LetterContext
): Promise<Letter> {
  const retryNote = context.retryFeedback
    ? `\n\nA previous draft was rejected by the validator. Fix these exact issues:\n${context.retryFeedback}`
    : "";
  const prompt = `Name: ${context.firstName}\nDate range: ${context.dateRange}\nPeriod: ${context.period}\nExcluded topic keys: ${JSON.stringify(context.exclusions)}${retryNote}\n\nStructured extraction JSON (your ONLY source of truth):\n${JSON.stringify(extraction, null, 2)}`;

  const raw = await completeJson(config, WRITE_SYSTEM, prompt, 0.35);
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const lines: LetterLine[] = Array.isArray(obj.lines)
    ? obj.lines.map((item, i) => {
        const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        const section = typeof rec.section === "string" ? rec.section : "theme";
        return {
          id: `line-${i + 1}`,
          section: section as LetterLine["section"],
          text: typeof rec.text === "string" ? rec.text.trim() : "",
          sourceMessageIds: Array.isArray(rec.sourceMessageIds)
            ? rec.sourceMessageIds.filter((id): id is string => typeof id === "string")
            : [],
          topicKey: typeof rec.topicKey === "string" ? rec.topicKey : undefined,
          topicLabel: typeof rec.topicLabel === "string" ? rec.topicLabel : undefined,
        };
      })
    : [];

  return {
    title: context.period === "weekly" ? "A letter about your week" : "A letter about your month",
    dateRange: context.dateRange,
    lines,
    generatedBy: "llm",
  };
}

function shortLabel(label: string): string {
  const cleaned = label.replace(/^(the|a|an)\s+/i, "");
  return cleaned.length > 34 ? `${cleaned.slice(0, 32).trimEnd()}…` : cleaned;
}

/**
 * Deterministic letter composer. Builds letter lines strictly from Extraction.
 * Used as the safe fallback after validator retries, and in Sample mode.
 * Never produces a day-by-day log, and keeps weekly letters well under 120 words.
 */
export function writeOffline(extraction: Extraction, context: LetterContext): Letter {
  const lines: LetterLine[] = [];
  let counter = 0;
  const push = (line: Omit<LetterLine, "id">) => {
    counter += 1;
    lines.push({ id: `line-${counter}`, ...line });
  };

  push({
    section: "greeting",
    text: `Dear ${context.firstName},`,
    sourceMessageIds: [],
  });

  const firstSource = extraction.themes[0]?.sourceMessageIds ?? [];

  if (context.period === "weekly") {
    if (firstSource.length) {
      push({
        section: "opening",
        text: "Here is what the week sounded like.",
        sourceMessageIds: firstSource,
      });
    }

    const leads = ["It sounded like", "It also sounded like", "And"];
    extraction.themes.forEach((theme, index) => {
      const lead = leads[Math.min(index, leads.length - 1)];
      const text =
        index === leads.length - 1
          ? `${lead} ${lowerFirst(theme.label)} seemed to be part of the week too.`
          : `${lead} ${lowerFirst(theme.label)} came up a fair bit.`;
      push({
        section: "theme",
        text,
        sourceMessageIds: theme.sourceMessageIds,
        topicKey: theme.key,
        topicLabel: shortLabel(theme.label),
      });
    });

    // One thing that helped, only if the user said it.
    extraction.helpful.slice(0, 1).forEach((item) => {
      push({
        section: "helpful",
        text: `${capitalize(item.label)}.`,
        sourceMessageIds: item.sourceMessageIds,
        topicKey: item.key,
        topicLabel: shortLabel(item.label),
      });
    });

    if (extraction.smallStep) {
      push({
        section: "step",
        text: "If next week has room for one small thing, keep one thing that already seemed to help — nothing more than that.",
        sourceMessageIds: extraction.smallStep.sourceMessageIds,
        topicKey: "small_step",
        topicLabel: "Small step",
      });
    }
  } else {
    if (firstSource.length) {
      push({
        section: "opening",
        text: "Four weeks of chats, looked at together — not as a tally, just as a picture of what took up space and what began to loosen.",
        sourceMessageIds: firstSource,
      });
    }

    extraction.themes.forEach((theme) => {
      const weeks = new Set(theme.sourceMessageIds.map((id) => id.split("-w")[1]?.[0]).filter(Boolean)).size;
      const spanText = weeks >= 3 ? "It came up across most of the month." : "It came up more than once.";
      push({
        section: "theme",
        text: `It sounded like ${lowerFirst(theme.label)} kept coming up. ${spanText}`,
        sourceMessageIds: theme.sourceMessageIds,
        topicKey: theme.key,
        topicLabel: shortLabel(theme.label),
      });
    });

    (extraction.faded ?? []).forEach((item) => {
      push({
        section: "faded",
        text: `${capitalize(item.label)} seemed to ease as the weeks went on. Later messages sounded like it took up less space.`,
        sourceMessageIds: item.sourceMessageIds,
        topicKey: item.key,
        topicLabel: shortLabel(item.label),
      });
    });

    extraction.helpful.slice(0, 2).forEach((item) => {
      push({
        section: "helpful",
        text: `${capitalize(item.label)}.`,
        sourceMessageIds: item.sourceMessageIds,
        topicKey: item.key,
        topicLabel: shortLabel(item.label),
      });
    });

    if (extraction.reflectionQuestion) {
      push({
        section: "reflection",
        text: extraction.reflectionQuestion.text,
        sourceMessageIds: extraction.reflectionQuestion.sourceMessageIds,
      });
    }

    (extraction.focusOptions ?? []).forEach((option) => {
      push({
        section: "focus",
        text: option.label,
        sourceMessageIds: option.sourceMessageIds,
        topicKey: option.key,
        topicLabel: "Next focus",
      });
    });
  }

  push({
    section: "closing",
    text: "— Wysa",
    sourceMessageIds: [],
  });

  return {
    title: context.period === "weekly" ? "A letter about your week" : "A letter about your month",
    dateRange: context.dateRange,
    lines,
    generatedBy: "sample",
  };
}

export function buildHonestNote(
  firstName: string,
  dateRange: string,
  period: Period,
  userMessageIds: string[]
): Letter {
  const when = period === "weekly" ? "this week" : "this month";
  return {
    title: period === "weekly" ? "A short note about your week" : "A short note about your month",
    dateRange,
    generatedBy: "sample",
    lines: [
      { id: "line-1", section: "greeting", text: `Dear ${firstName},`, sourceMessageIds: [] },
      {
        id: "line-2",
        section: "honest_note",
        text: `You didn't say much ${when}, and that's okay. We won't try to read between the lines or guess how it went. Whenever you feel like talking, we're here.`,
        // The few messages present are the evidence that there was too little to summarise.
        sourceMessageIds: userMessageIds,
      },
      { id: "line-3", section: "closing", text: "— Wysa", sourceMessageIds: [] },
    ],
  };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
