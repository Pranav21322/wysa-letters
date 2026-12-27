import { completeJson, getLlmConfig, type LlmConfig } from "@/lib/llm";
import type {
  ChatMessage,
  EvidenceItem,
  Extraction,
  FocusOption,
  Period,
} from "@/lib/types";

export const MIN_USER_MESSAGES = 4;
export const MIN_ACTIVE_DAYS = 3;

export function isTooLittleData(messages: ChatMessage[], period: Period): boolean {
  const userMessages = messages.filter((m) => m.sender === "user");
  if (userMessages.length < MIN_USER_MESSAGES * (period === "monthly" ? 2 : 1)) return true;
  const activeDays = new Set(userMessages.map((m) => `${m.week}-${m.day}`));
  return activeDays.size < MIN_ACTIVE_DAYS;
}

export function sanitizeExtraction(
  raw: unknown,
  validIds: Set<string>,
  exclusions: string[],
  period: Period
): Extraction {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const excluded = new Set(exclusions);

  const cleanEvidence = (input: unknown, limit: number): EvidenceItem[] => {
    if (!Array.isArray(input)) return [];
    return input
      .map((item, i) => {
        const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        const key = typeof rec.key === "string" ? slugify(rec.key) : `topic_${i}`;
        return {
          key,
          label: asText(rec.label, 90),
          summary: asText(rec.summary, 260),
          sourceMessageIds: asIds(rec.sourceMessageIds).filter((id) => validIds.has(id)),
        };
      })
      .filter((item) => item.label && item.sourceMessageIds.length > 0 && !excluded.has(item.key))
      .slice(0, limit);
  };

  const themes = cleanEvidence(obj.themes, 3);
  const helpful = cleanEvidence(obj.helpful, 3);
  const faded = period === "monthly" ? cleanEvidence(obj.faded, 2) : undefined;

  const smallStep = period === "weekly" ? cleanStep(obj.smallStep, validIds) : undefined;
  const reflectionQuestion =
    period === "monthly" ? cleanReflection(obj.reflectionQuestion, validIds) : undefined;

  const rawFocus = Array.isArray(obj.focusOptions) ? obj.focusOptions : [];
  const focusOptions: FocusOption[] | undefined =
    period === "monthly"
      ? rawFocus
          .map((item, i) => {
            const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
            const key = typeof rec.key === "string" ? slugify(rec.key) : `focus_${i}`;
            return {
              key,
              label: asText(rec.label, 100),
              sourceMessageIds: asIds(rec.sourceMessageIds).filter((id) => validIds.has(id)),
            };
          })
          .filter((item) => item.label && item.sourceMessageIds.length > 0 && !excluded.has(item.key))
          .slice(0, 3)
      : undefined;

  return {
    period,
    themes,
    helpful,
    faded,
    smallStep,
    reflectionQuestion,
    focusOptions,
  };
}

function asText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\s+/g, " ").slice(0, maxLength);
}

function asIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((id): id is string => typeof id === "string" && id.length > 0))];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
}

function cleanStep(value: unknown, validIds: Set<string>) {
  const rec = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const text = asText(rec.text, 180);
  const sourceMessageIds = asIds(rec.sourceMessageIds).filter((id) => validIds.has(id));
  return text && sourceMessageIds.length ? { text, sourceMessageIds } : undefined;
}

function cleanReflection(value: unknown, validIds: Set<string>) {
  const rec = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const text = asText(rec.text, 180);
  const sourceMessageIds = asIds(rec.sourceMessageIds).filter((id) => validIds.has(id));
  return text && sourceMessageIds.length ? { text, sourceMessageIds } : undefined;
}

const EXTRACT_SYSTEM = `You extract grounded, hedge-phrased notes from a user's supportive chat messages. You are NOT writing to the user.

Hard rules:
- Only user messages are provided. Never invent events, feelings, or positives.
- Return ONLY valid JSON, no prose or markdown.
- Every theme, helpful item, small step, reflection question, and focus option MUST include sourceMessageIds: an array of exact message IDs from the input that directly support it.
- Never include clinical diagnoses, mood scores, streaks, ratings, or verbatim quotes of painful text.
- No day-by-day recap or chronological diary ("on Monday...", "then on Tuesday..."). Summarise what it sounded like overall, not a sequence of days.
- Use hedged, observational phrasing ("it sounded like...", "it seemed like...") instead of stating the user's feelings as facts.
- "helpful" must ONLY contain things the user explicitly said helped or felt good. If none, return [].
- Weekly: 2-3 themes, 0-1 helpful item, 0-1 smallStep grounded in something the user already mentioned.
- Monthly: 2-3 main themes that kept coming up, 0-2 "faded" items only when later messages show something eased, 0-2 helpful items, 1 reflectionQuestion, 2-3 focusOptions grounded in what the user said.
- Use stable snake_case keys for themes, helpful, faded, and focusOptions so they can be excluded later.

JSON shape:
{
  "themes": [{"key":"...","label":"short neutral label","summary":"one short hedged sentence, no day list","sourceMessageIds":["..."]}],
  "helpful": [{"key":"...","label":"short neutral label","summary":"one short hedged sentence","sourceMessageIds":["..."]}],
  "faded": [{"key":"...","label":"short neutral label","summary":"one short hedged sentence","sourceMessageIds":["..."]}],
  "smallStep": {"text":"one small optional suggestion grounded in user's own words","sourceMessageIds":["..."]},
  "reflectionQuestion": {"text":"one gentle question grounded in the month","sourceMessageIds":["..."]},
  "focusOptions": [{"key":"...","label":"short choice","sourceMessageIds":["..."]}]
}`;

export async function extractWithLlm(
  config: LlmConfig,
  messages: ChatMessage[],
  period: Period,
  exclusions: string[]
): Promise<Extraction> {
  const userMessages = messages.filter((m) => m.sender === "user");
  const validIds = new Set(userMessages.map((m) => m.id));
  const payload = userMessages.map((m) => ({
    id: m.id,
    week: m.week,
    day: m.day,
    time: m.time,
    text: m.text,
  }));

  const prompt = `Period: ${period}\nExclude these topic keys entirely: ${JSON.stringify(exclusions)}\n\nUser messages (chronological):\n${JSON.stringify(payload, null, 2)}`;
  const raw = await completeJson(config, EXTRACT_SYSTEM, prompt, 0.1);
  return sanitizeExtraction(raw, validIds, exclusions, period);
}

// ---------------------------------------------------------------------------
// Offline, rule-based extractor used in clearly labelled Sample mode.
// Every item is tied to real message IDs from the current (possibly edited) chat.
// ---------------------------------------------------------------------------

interface TopicRule {
  key: string;
  label: string;
  pattern: RegExp;
  excludeIf?: RegExp;
}

const TOPIC_RULES: TopicRule[] = [
  {
    key: "work_deadline",
    label: "work deadlines and review pressure",
    pattern: /\b(deadline|deck|client review|review went|slides|numbers slide|Q3 numbers|rework|working till|worked till|client)\b/i,
    excludeIf: /\b(move the client call|10 AM call slot)\b/i,
  },
  {
    key: "sleep_and_rest",
    label: "sleep and restless nights",
    pattern: /\b(sleep|slept|woke up|1:30|3 AM|midnight|scrolled until|insomnia|wired)\b/i,
    excludeIf: /\b(slept better|slept till 9|first proper rest|not wired at 3 AM)\b/i,
  },
  {
    key: "commute",
    label: "the long commute",
    pattern: /\b(commute|drive back|leaving 20 minutes early|traffic)\b/i,
  },
  {
    key: "client_calls",
    label: "early and late client calls",
    pattern: /\b(client call|7 AM call|7:30|10 AM call|late call|call slot)\b/i,
  },
  {
    key: "unclear_feedback",
    label: "unclear feedback at work",
    pattern: /\b(didn't say what exactly|asked for specifics|asking for one concrete|Q3 numbers need rework|finally signed off)\b/i,
  },
  {
    key: "sunday_dread",
    label: "Sundays before the week ahead",
    pattern: /\b(dreading Monday|Sunday dread|dreading tomorrow)\b/i,
  },
  {
    key: "friction_at_home",
    label: "a moment at home",
    pattern: /\b(snapped|flatmate|feel bad about it)\b/i,
  },
  {
    key: "feeling_weighed_down",
    label: "heavy days",
    pattern: /\b(heavy|burden|nothing feels real|one day at a time|doesn't want to talk|too tired to talk)\b/i,
  },
];

interface HelpfulRule {
  key: string;
  label: string;
  pattern: RegExp;
}

const HELPFUL_RULES: HelpfulRule[] = [
  { key: "evening_walk", label: "an evening walk without your phone", pattern: /\b(went for a walk|short walk|go for a walk|walk around the block|morning walk)\b/i },
  { key: "phone_free_evening", label: "putting the phone away", pattern: /\b(no phone|put my phone away|turned off email|offline after|left it for tomorrow|no podcast)\b/i },
  { key: "talking_to_someone", label: "talking with someone close", pattern: /\b(called my sister|called Amit|called my brother|talked about nothing important|actually laughed)\b/i },
  { key: "real_rest", label: "getting some proper rest", pattern: /\b(slept till 9|first proper rest|slept better)\b/i },
  { key: "filter_coffee", label: "a small everyday pleasure", pattern: /\b(filter coffee)\b/i },
  { key: "small_preparation", label: "a small bit of preparation", pattern: /\b(packed lunches)\b/i },
  { key: "call_boundary", label: "moving a call to a kinder hour", pattern: /\b(move the client call|10 AM call slot)\b/i },
  { key: "asking_for_clarity", label: "asking for specifics", pattern: /\b(asking for specifics|asked my manager)\b/i },
];

interface FadedRule {
  key: string;
  label: string;
  earlyPattern: RegExp;
  laterPattern: RegExp;
}

const FADED_RULES: FadedRule[] = [
  {
    key: "restless_sleep",
    label: "3 AM wake-ups",
    earlyPattern: /\b(Woke up at 3|couldn't get back to sleep|Sleep was bad again|scrolled until 1:30)\b/i,
    laterPattern: /\b(Slept better this week|not wired at 3 AM|First proper rest)\b/i,
  },
  {
    key: "sunday_dread",
    label: "Sunday evening build-up",
    earlyPattern: /\b(Already dreading Monday|Still a bit of Sunday dread)\b/i,
    laterPattern: /\b(quieter than last week|Not dreading tomorrow)\b/i,
  },
  {
    key: "commute_ruining_day",
    label: "the commute spilling into the day",
    earlyPattern: /\b(Two-hour commute again|commute felt less awful)\b/i,
    laterPattern: /\b(doesn't ruin the whole day anymore)\b/i,
  },
  {
    key: "early_client_calls",
    label: "7:30 AM client calls",
    earlyPattern: /\b(7 AM call|late call with the client)\b/i,
    laterPattern: /\b(call slot is holding|Mornings feel like mine again)\b/i,
  },
];

function summarizeEvidence(messages: ChatMessage[], period: Period): string {
  if (period === "monthly") {
    const weeks = [...new Set(messages.map((m) => m.week))].sort();
    return `It sounded like this came up across ${weeks.length === 1 ? "one week" : `${weeks.length} weeks`}.`;
  }
  return "It sounded like this came up more than once during the week.";
}

export function extractOffline(
  messages: ChatMessage[],
  period: Period,
  exclusions: string[]
): Extraction {
  const excluded = new Set(exclusions);
  const userMessages = messages.filter(
    (m) => m.sender === "user" && !excluded.has(`msg:${m.id}`)
  );

  // Themes: rank by number of distinct matching messages, then by distinct weeks/days.
  const themeCandidates = TOPIC_RULES.filter((rule) => !excluded.has(rule.key))
    .map((rule) => {
      const matched = userMessages.filter(
        (m) => rule.pattern.test(m.text) && !(rule.excludeIf && rule.excludeIf.test(m.text))
      );
      return {
        key: rule.key,
        label: rule.label,
        summary: summarizeEvidence(matched, period),
        sourceMessageIds: matched.slice(0, 6).map((m) => m.id),
        score: matched.length,
      };
    })
    .filter((item) => item.score > 0 && item.sourceMessageIds.length > 0)
    .sort((a, b) => b.score - a.score);

  let themes = themeCandidates.slice(0, 3);

  // Monthly: prefer themes that persisted across multiple weeks.
  if (period === "monthly" && themeCandidates.length > 3) {
    const withSpan = themeCandidates.map((item) => {
      const weeks = new Set(
        item.sourceMessageIds
          .map((id) => userMessages.find((m) => m.id === id)?.week)
          .filter((w): w is number => typeof w === "number")
      );
      return { ...item, span: weeks.size };
    });
    themes = withSpan
      .sort((a, b) => b.span - a.span || b.score - a.score)
      .slice(0, 3)
      .map(({ span: _span, ...rest }) => rest);
  }

  // Helpful: greedy, non-overlapping source assignment, only user-said things.
  const usedHelpfulIds = new Set<string>();
  const helpful: EvidenceItem[] = [];
  for (const rule of HELPFUL_RULES) {
    if (excluded.has(rule.key)) continue;
    const matched = userMessages.filter(
      (m) => rule.pattern.test(m.text) && !usedHelpfulIds.has(m.id)
    );
    if (matched.length) {
      matched.forEach((m) => usedHelpfulIds.add(m.id));
      helpful.push({
        key: rule.key,
        label: rule.label,
        summary: summarizeEvidence(matched, period),
        sourceMessageIds: matched.slice(0, 3).map((m) => m.id),
      });
    }
    if (helpful.length >= (period === "weekly" ? 3 : 3)) break;
  }

  const faded: EvidenceItem[] | undefined =
    period === "monthly"
      ? FADED_RULES.filter((rule) => !excluded.has(rule.key))
          .map((rule) => {
            const early = userMessages.filter((m) => rule.earlyPattern.test(m.text));
            const later = userMessages.filter((m) => rule.laterPattern.test(m.text));
            const sourceMessageIds = [...early, ...later].slice(0, 4).map((m) => m.id);
            return {
              key: rule.key,
              label: rule.label,
              summary: later.length
                ? "Present earlier in the month, with later messages showing it eased."
                : "Mentioned earlier in the month.",
              sourceMessageIds,
            };
          })
          .filter((item) => item.sourceMessageIds.length >= 2)
          .slice(0, 2)
      : undefined;

  // Small step: only if the user already named a concrete thing they tried/want to keep.
  let smallStep: Extraction["smallStep"];
  if (period === "weekly") {
    const stepMessage = userMessages.find((m) =>
      /\b(Trying to keep|Packed lunches|put my phone away|walk|offline after|9:30)\b/i.test(m.text)
    );
    if (stepMessage && !excluded.has("small_step")) {
      smallStep = {
        text: "If it fits with next week, keep one small thing that already worked — nothing more than that.",
        sourceMessageIds: [stepMessage.id],
      };
    }
  }

  // Monthly reflection + focus choices, grounded in what the user actually tried.
  let reflectionQuestion: Extraction["reflectionQuestion"];
  let focusOptions: FocusOption[] | undefined;
  if (period === "monthly") {
    const anchorIds = helpful
      .flatMap((item) => item.sourceMessageIds)
      .slice(0, 4);
    if (anchorIds.length) {
      reflectionQuestion = {
        text: "Looking back at the small things that made a difference, which one felt most like yours to keep?",
        sourceMessageIds: anchorIds,
      };
      focusOptions = helpful
        .slice(0, 3)
        .map((item) => ({
          key: `focus_${item.key}`,
          label: `Keep ${item.label}`,
          sourceMessageIds: item.sourceMessageIds.slice(0, 2),
        }))
        .filter((item) => !excluded.has(item.key));
      if (focusOptions.length === 0) focusOptions = undefined;
    }
  }

  return {
    period,
    themes,
    helpful,
    faded: faded && faded.length ? faded : undefined,
    smallStep,
    reflectionQuestion,
    focusOptions,
    tooLittleData: isTooLittleData(messages, period),
  };
}

export function llmConfigOrNull(): LlmConfig | null {
  return getLlmConfig();
}
