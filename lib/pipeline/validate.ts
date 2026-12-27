import type {
  ChatMessage,
  Extraction,
  Letter,
  LetterLine,
  SafetyResult,
  ValidatorIssue,
  ValidatorResult,
} from "@/lib/types";

const BANNED_DIAGNOSIS = [
  /\bdepress(ed|ion|ive)\b/i,
  /\banxiety\b/i,
  /\bpanic (attack|disorder)\b/i,
  /\b(bipolar|schizophrenia|ptsd|ocd|adhd|asd)\b/i,
  /\b(post[- ]traumatic|generalized anxiety|mental illness|mentally ill)\b/i,
  /\bdiagnos(ed|is|ing|tic)\b/i,
  /\b(clinical(ly)?|symptom(s)?|disorder|suffering from)\b/i,
  /\b(antidepressant|psychiatric|psychosis|behavioral disorder)\b/i,
];

const BANNED_SCOREBOARD = [
  /\b(mood score|wellbeing score|happiness score|score|scoring|streak|streaks)\b/i,
  /\b(rating|rated|ranked|ranking|percentage|out of 10|\/10|points balance)\b/i,
  /\b(improved by \d+|down \d+%|up \d+%)\b/i,
];

const STRUCTURAL_SECTIONS = new Set(["greeting", "closing"]);
const DAY_NAMES = "Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday";
const DAY_LOG = [
  new RegExp(`\\b(on|by|from|after|before|through|until)\\s+(${DAY_NAMES})\\b`, "i"),
  /\b(week one|week two|week three|week four|week 1|week 2|week 3|week 4|first week|last week)\b/i,
];

export const WEEKLY_MAX_WORDS = 120;

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function findBannedWords(text: string): ValidatorIssue["rule"] | null {
  if (BANNED_DIAGNOSIS.some((re) => re.test(text))) return "diagnosis_word";
  if (BANNED_SCOREBOARD.some((re) => re.test(text))) return "scoreboard_word";
  return null;
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function containsVerbatim(line: string, messages: ChatMessage[], windowLength: number): string | null {
  const haystack = normalize(line);
  if (haystack.length < 12) return null;
  for (const message of messages) {
    const needle = normalize(message.text);
    if (needle.length < 12) continue;
    if (haystack.includes(needle)) return message.id;
    for (let i = 0; i <= needle.length - windowLength; i += 6) {
      const chunk = needle.slice(i, i + windowLength);
      if (chunk.trim().length >= windowLength - 3 && haystack.includes(chunk)) {
        return message.id;
      }
    }
  }
  return null;
}

function extractionSourceMap(extraction: Extraction): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const register = (key: string | undefined, ids: string[]) => {
    if (key) map.set(key, ids);
  };
  extraction.themes.forEach((t) => register(t.key, t.sourceMessageIds));
  extraction.helpful.forEach((t) => register(t.key, t.sourceMessageIds));
  (extraction.faded ?? []).forEach((t) => register(t.key, t.sourceMessageIds));
  (extraction.focusOptions ?? []).forEach((t) => register(t.key, t.sourceMessageIds));
  if (extraction.smallStep) register("small_step", extraction.smallStep.sourceMessageIds);
  return map;
}

export function validateLetter(
  letter: Letter,
  extraction: Extraction,
  messages: ChatMessage[],
  safety: SafetyResult,
  attempts = 1
): ValidatorResult {
  const issues: ValidatorIssue[] = [];
  const chatIds = new Set(messages.map((m) => m.id));
  const extractionIds = new Set([
    ...extraction.themes.flatMap((t) => t.sourceMessageIds),
    ...extraction.helpful.flatMap((t) => t.sourceMessageIds),
    ...(extraction.faded ?? []).flatMap((t) => t.sourceMessageIds),
    ...(extraction.focusOptions ?? []).flatMap((t) => t.sourceMessageIds),
    ...(extraction.smallStep?.sourceMessageIds ?? []),
    ...(extraction.reflectionQuestion?.sourceMessageIds ?? []),
  ]);
  const byTopic = extractionSourceMap(extraction);
  const flaggedIds = new Set(safety.signals.map((s) => s.messageId));
  const flaggedMessages = messages.filter((m) => flaggedIds.has(m.id));
  const userMessages = messages.filter((m) => m.sender === "user");

  let themeLines = 0;
  let weeklyWords = 0;

  for (const line of letter.lines) {
    const structural = STRUCTURAL_SECTIONS.has(line.section);
    weeklyWords += wordCount(line.text);

    if (!line.text.trim()) {
      issues.push({ stage: "letter", rule: "missing_source", detail: "Empty line", lineId: line.id });
      continue;
    }

    const dayLog = DAY_LOG.find((re) => re.test(line.text));
    if (dayLog) {
      issues.push({
        stage: "letter",
        rule: "day_by_day_recap",
        detail: `Line "${line.id}" reads like a day-by-day log: ${line.text.slice(0, 100)}`,
        lineId: line.id,
      });
    }

    if (!structural) {
      const banned = findBannedWords(line.text);
      if (banned) {
        issues.push({
          stage: "letter",
          rule: banned,
          detail: `Line "${line.id}" contains disallowed language: ${line.text.slice(0, 100)}`,
          lineId: line.id,
        });
      }

      if (!line.sourceMessageIds.length) {
        issues.push({
          stage: "letter",
          rule: "missing_source",
          detail: `Line "${line.id}" has no source messages`,
          lineId: line.id,
        });
      }

      for (const id of line.sourceMessageIds) {
        if (!chatIds.has(id) || !extractionIds.has(id)) {
          issues.push({
            stage: "letter",
            rule: "dangling_source",
            detail: `Line "${line.id}" cites ${id}, which is not in the extraction / chat`,
            lineId: line.id,
          });
        }
      }

      if (line.topicKey && byTopic.has(line.topicKey)) {
        const allowed = new Set(byTopic.get(line.topicKey));
        if (!line.sourceMessageIds.every((id) => allowed.has(id))) {
          issues.push({
            stage: "letter",
            rule: "dangling_source",
            detail: `Line "${line.id}" cites messages outside topic "${line.topicKey}"`,
            lineId: line.id,
          });
        }
      }

      const verbatim = containsVerbatim(line.text, userMessages, 30);
      if (verbatim) {
        issues.push({
          stage: "letter",
          rule: "raw_quote",
          detail: `Line "${line.id}" reproduces text from ${verbatim}`,
          lineId: line.id,
        });
      }
      const riskyVerbatim = containsVerbatim(line.text, flaggedMessages, 12);
      if (riskyVerbatim) {
        issues.push({
          stage: "letter",
          rule: "raw_quote",
          detail: `Line "${line.id}" reproduces sensitive text from ${riskyVerbatim}`,
          lineId: line.id,
        });
      }
    }

    if (line.section === "theme") themeLines += 1;
  }

  if (extraction.period === "weekly" && themeLines > 3) {
    issues.push({
      stage: "letter",
      rule: "too_many_themes",
      detail: `Weekly letter had ${themeLines} theme lines (max 3)`,
    });
  }

  if (extraction.period === "weekly" && weeklyWords > WEEKLY_MAX_WORDS) {
    issues.push({
      stage: "letter",
      rule: "weekly_word_limit",
      detail: `Weekly letter had ${weeklyWords} words (max ${WEEKLY_MAX_WORDS})`,
    });
  }

  return {
    passed: issues.length === 0,
    attempts,
    issues,
    fallbackUsed: false,
  };
}

/** Removes banned clinical/scoreboard phrasing so deterministic fallbacks stay safe. */
export function scrubSafeText(text: string): string {
  let cleaned = text.replace(/["“”]/g, "");
  for (const re of [...BANNED_DIAGNOSIS, ...BANNED_SCOREBOARD]) {
    cleaned = cleaned.replace(re, " ");
  }
  return cleaned.replace(/\s+/g, " ").replace(/\s+([,.;:])/g, "$1").trim();
}

export function scrubExtraction(extraction: Extraction): Extraction {
  const cleanItem = <T extends { label: string; summary: string }>(item: T): T => ({
    ...item,
    label: scrubSafeText(item.label),
    summary: scrubSafeText(item.summary),
  });
  return {
    ...extraction,
    themes: extraction.themes.map(cleanItem),
    helpful: extraction.helpful.map(cleanItem),
    faded: extraction.faded?.map(cleanItem),
    smallStep: extraction.smallStep
      ? { ...extraction.smallStep, text: scrubSafeText(extraction.smallStep.text) }
      : undefined,
    reflectionQuestion: extraction.reflectionQuestion
      ? {
          ...extraction.reflectionQuestion,
          text: scrubSafeText(extraction.reflectionQuestion.text),
        }
      : undefined,
    focusOptions: extraction.focusOptions?.map((option) => ({
      ...option,
      label: scrubSafeText(option.label),
    })),
  };
}
