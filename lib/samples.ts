import { getUserById } from "@/lib/data/demoUsers";
import type { ChatMessage, Extraction, Letter, LetterLine, Period } from "@/lib/types";

interface CuratedFixture {
  extraction: Extraction;
  lines: LetterLine[];
}

const ANANYA_WEEKLY: CuratedFixture = {
  extraction: {
    period: "weekly",
    themes: [
      {
        key: "work_deadline",
        label: "Deadline pressure at work",
        summary: "It sounded like deadline pressure and the numbers slide ran through much of the week, and the review was completed.",
        sourceMessageIds: [
          "ananya-w1-mon-01",
          "ananya-w1-mon-03",
          "ananya-w1-tue-01",
          "ananya-w1-thu-01",
          "ananya-w1-thu-02",
          "ananya-w1-fri-01",
        ],
      },
      {
        key: "sleep_and_rest",
        label: "Restless nights and early waking",
        summary: "It sounded like late scrolling and thin sleep, followed by some proper rest.",
        sourceMessageIds: [
          "ananya-w1-tue-01",
          "ananya-w1-tue-03",
          "ananya-w1-wed-01",
          "ananya-w1-thu-01",
          "ananya-w1-sat-01",
        ],
      },
      {
        key: "friction_at_home",
        label: "A moment at home",
        summary: "It sounded like a brief moment with your flatmate stayed with you.",
        sourceMessageIds: ["ananya-w1-wed-02"],
      },
    ],
    helpful: [
      {
        key: "evening_walk",
        label: "A walk without your phone",
        summary: "You said a phone-free walk and filter coffee after work helped you breathe again.",
        sourceMessageIds: ["ananya-w1-fri-03", "ananya-w1-fri-04"],
      },
      {
        key: "family_call",
        label: "Calling your sister",
        summary: "A long, ordinary call with your sister.",
        sourceMessageIds: ["ananya-w1-sat-03"],
      },
    ],
    smallStep: {
      text: "If next week has room for one small thing, you already named it: keep the walk, or put your phone away before bed.",
      sourceMessageIds: ["ananya-w1-sun-01", "ananya-w1-fri-03"],
    },
  },
  lines: [
    { id: "l1", section: "greeting", text: "Dear Ananya,", sourceMessageIds: [] },
    {
      id: "l2",
      section: "opening",
      text: "Here is what the week sounded like, in case it helps.",
      sourceMessageIds: ["ananya-w1-mon-01"],
    },
    {
      id: "l3",
      section: "theme",
      text: "It sounded like a deadline sat close for much of the week, with the numbers slide on your mind and the review now behind you.",
      sourceMessageIds: [
        "ananya-w1-mon-01",
        "ananya-w1-mon-03",
        "ananya-w1-tue-01",
        "ananya-w1-thu-01",
        "ananya-w1-thu-02",
        "ananya-w1-fri-01",
      ],
      topicKey: "work_deadline",
      topicLabel: "Work deadline",
    },
    {
      id: "l4",
      section: "theme",
      text: "It sounded like sleep was thin for a few nights, before some proper rest arrived.",
      sourceMessageIds: [
        "ananya-w1-tue-01",
        "ananya-w1-tue-03",
        "ananya-w1-wed-01",
        "ananya-w1-thu-01",
        "ananya-w1-sat-01",
      ],
      topicKey: "sleep_and_rest",
      topicLabel: "Restless nights",
    },
    {
      id: "l5",
      section: "theme",
      text: "There was also a small moment at home that seemed to stay with you.",
      sourceMessageIds: ["ananya-w1-wed-02"],
      topicKey: "friction_at_home",
      topicLabel: "A moment at home",
    },
    {
      id: "l6",
      section: "helpful",
      text: "A walk with your phone put away, and a filter coffee on the way back.",
      sourceMessageIds: ["ananya-w1-fri-03", "ananya-w1-fri-04"],
      topicKey: "evening_walk",
      topicLabel: "Phone-free walk",
    },
    {
      id: "l7",
      section: "step",
      text: "If next week has room for one small thing, you already named it: keep the walk, or put your phone away before bed.",
      sourceMessageIds: ["ananya-w1-sun-01", "ananya-w1-fri-03"],
      topicKey: "small_step",
      topicLabel: "Small step",
    },
    { id: "l8", section: "closing", text: "— Wysa", sourceMessageIds: [] },
  ],
};

const KABIR_MONTHLY: CuratedFixture = {
  extraction: {
    period: "monthly",
    themes: [
      {
        key: "client_calls",
        label: "Early and late client calls",
        summary: "It sounded like call timing came up across the month, then eased after a boundary was set.",
        sourceMessageIds: [
          "kabir-w1-mon-01",
          "kabir-w1-tue-01",
          "kabir-w2-wed-01",
          "kabir-w3-wed-01",
          "kabir-w4-thu-01",
        ],
      },
      {
        key: "commute",
        label: "The long commute",
        summary: "It sounded like the commute stayed long, but stopped colouring the whole day.",
        sourceMessageIds: [
          "kabir-w1-mon-01",
          "kabir-w2-mon-01",
          "kabir-w3-mon-01",
          "kabir-w4-fri-01",
        ],
      },
      {
        key: "unclear_feedback",
        label: "Unclear feedback at work",
        summary: "It sounded like vague feedback sat with you, and asking for specifics helped.",
        sourceMessageIds: ["kabir-w1-fri-01", "kabir-w4-wed-01"],
      },
    ],
    faded: [
      {
        key: "restless_sleep",
        label: "3 AM wake-ups",
        summary: "It sounded like the small-hours wake-ups settled.",
        sourceMessageIds: ["kabir-w1-wed-01", "kabir-w2-thu-01"],
      },
      {
        key: "sunday_dread_faded",
        label: "Sunday evening build-up",
        summary: "It sounded like the build-up before Monday got quieter.",
        sourceMessageIds: ["kabir-w1-sun-01", "kabir-w2-sun-01", "kabir-w4-sun-01"],
      },
    ],
    helpful: [
      {
        key: "small_routines",
        label: "A morning walk and an end-of-day cutoff",
        summary: "It sounded like walking before screens and switching off email at 9:30 helped.",
        sourceMessageIds: [
          "kabir-w2-tue-01",
          "kabir-w3-sat-01",
          "kabir-w2-wed-01",
          "kabir-w4-tue-01",
          "kabir-w3-wed-01",
          "kabir-w4-thu-01",
        ],
      },
    ],
    reflectionQuestion: {
      text: "Of the small boundaries you tried this month, which one seemed most like yours to keep?",
      sourceMessageIds: ["kabir-w2-tue-01", "kabir-w2-wed-01", "kabir-w3-wed-01"],
    },
    focusOptions: [
      {
        key: "focus_morning_walk",
        label: "Keep the walk before the inbox",
        sourceMessageIds: ["kabir-w2-tue-01", "kabir-w4-mon-01"],
      },
      {
        key: "focus_offline_cutoff",
        label: "Keep the 9:30 offline cutoff",
        sourceMessageIds: ["kabir-w2-wed-01", "kabir-w4-tue-01"],
      },
      {
        key: "focus_call_slot",
        label: "Hold the 10 AM call slot",
        sourceMessageIds: ["kabir-w3-wed-01", "kabir-w4-thu-01"],
      },
    ],
  },
  lines: [
    { id: "m1", section: "greeting", text: "Dear Kabir,", sourceMessageIds: [] },
    {
      id: "m2",
      section: "opening",
      text: "Four weeks of chats, looked at together — not a tally, just what seemed to take up space and what began to loosen.",
      sourceMessageIds: ["kabir-w1-mon-01"],
    },
    {
      id: "m3",
      section: "theme",
      text: "It sounded like call timing kept coming up, especially early starts and calls that ran late. Moving the standing call to a kinder hour seemed to help.",
      sourceMessageIds: [
        "kabir-w1-mon-01",
        "kabir-w1-tue-01",
        "kabir-w3-wed-01",
        "kabir-w4-thu-01",
      ],
      topicKey: "client_calls",
      topicLabel: "Client call timing",
    },
    {
      id: "m4",
      section: "theme",
      text: "It sounded like the long commute stayed, though it seemed to colour less of the day as time went on.",
      sourceMessageIds: ["kabir-w1-mon-01", "kabir-w2-mon-01", "kabir-w4-fri-01"],
      topicKey: "commute",
      topicLabel: "The commute",
    },
    {
      id: "m5",
      section: "theme",
      text: "It sounded like unclear feedback sat with you, and that asking for specifics moved things forward.",
      sourceMessageIds: ["kabir-w1-fri-01", "kabir-w4-wed-01"],
      topicKey: "unclear_feedback",
      topicLabel: "Unclear feedback",
    },
    {
      id: "m6",
      section: "faded",
      text: "The 3 AM wake-ups. Later messages sounded like sleep had settled a little.",
      sourceMessageIds: ["kabir-w1-wed-01", "kabir-w2-thu-01"],
      topicKey: "restless_sleep",
      topicLabel: "3 AM wake-ups",
    },
    {
      id: "m7",
      section: "faded",
      text: "Sunday evenings before the week ahead also seemed to get quieter.",
      sourceMessageIds: ["kabir-w1-sun-01", "kabir-w2-sun-01", "kabir-w4-sun-01"],
      topicKey: "sunday_dread_faded",
      topicLabel: "Sunday evenings",
    },
    {
      id: "m8",
      section: "helpful",
      text: "A short walk before opening the laptop, an end-of-day cutoff for email, and asking for a later call slot.",
      sourceMessageIds: [
        "kabir-w2-tue-01",
        "kabir-w3-sat-01",
        "kabir-w2-wed-01",
        "kabir-w4-tue-01",
        "kabir-w3-wed-01",
        "kabir-w4-thu-01",
      ],
      topicKey: "small_routines",
      topicLabel: "Small routines",
    },
    {
      id: "m9",
      section: "reflection",
      text: "Of the small boundaries you tried, which one seemed most like yours to keep?",
      sourceMessageIds: ["kabir-w2-tue-01", "kabir-w2-wed-01", "kabir-w3-wed-01"],
    },
    {
      id: "m10",
      section: "focus",
      text: "If you want a focus next month:",
      sourceMessageIds: ["kabir-w2-tue-01", "kabir-w2-wed-01", "kabir-w3-wed-01"],
    },
    {
      id: "m11",
      section: "focus",
      text: "Keep the walk before the inbox",
      sourceMessageIds: ["kabir-w2-tue-01", "kabir-w4-mon-01"],
      topicKey: "focus_morning_walk",
      topicLabel: "Next focus",
    },
    {
      id: "m12",
      section: "focus",
      text: "Keep the 9:30 offline cutoff",
      sourceMessageIds: ["kabir-w2-wed-01", "kabir-w4-tue-01"],
      topicKey: "focus_offline_cutoff",
      topicLabel: "Next focus",
    },
    {
      id: "m13",
      section: "focus",
      text: "Hold the 10 AM call slot",
      sourceMessageIds: ["kabir-w3-wed-01", "kabir-w4-thu-01"],
      topicKey: "focus_call_slot",
      topicLabel: "Next focus",
    },
    { id: "m14", section: "closing", text: "— Wysa", sourceMessageIds: [] },
  ],
};

const KABIR_WEEK4: CuratedFixture = {
  extraction: {
    period: "weekly",
    themes: [
      {
        key: "boundaries_holding",
        label: "Boundaries that held",
        summary: "It sounded like the morning walk, offline cutoff and later call slot held.",
        sourceMessageIds: [
          "kabir-w4-mon-01",
          "kabir-w4-tue-01",
          "kabir-w4-thu-01",
        ],
      },
      {
        key: "work_follow_through",
        label: "Work reaching a close",
        summary: "It sounded like asking for specifics led to the Q3 numbers being signed off.",
        sourceMessageIds: ["kabir-w4-wed-01"],
      },
      {
        key: "commute_still_long",
        label: "The commute, still long",
        summary: "It sounded like the commute remained long but took up less of the day.",
        sourceMessageIds: ["kabir-w4-fri-01"],
      },
    ],
    helpful: [
      {
        key: "morning_walk",
        label: "Starting with a walk",
        summary: "It sounded like starting with the walk instead of the inbox helped.",
        sourceMessageIds: ["kabir-w4-mon-01"],
      },
    ],
    smallStep: {
      text: "If next week has room for one small thing, you already named it: keep the offline cutoff.",
      sourceMessageIds: ["kabir-w4-tue-01"],
    },
  },
  lines: [
    { id: "kw1", section: "greeting", text: "Dear Kabir,", sourceMessageIds: [] },
    {
      id: "kw2",
      section: "opening",
      text: "Here is what the week sounded like.",
      sourceMessageIds: ["kabir-w4-mon-01"],
    },
    {
      id: "kw3",
      section: "theme",
      text: "It sounded like the boundaries you set earlier began to hold — a morning walk, an offline cutoff, and a later call slot.",
      sourceMessageIds: ["kabir-w4-mon-01", "kabir-w4-tue-01", "kabir-w4-thu-01"],
      topicKey: "boundaries_holding",
      topicLabel: "Boundaries holding",
    },
    {
      id: "kw4",
      section: "theme",
      text: "It sounded like work reached a clean ending, once you asked for specifics.",
      sourceMessageIds: ["kabir-w4-wed-01"],
      topicKey: "work_follow_through",
      topicLabel: "Work signed off",
    },
    {
      id: "kw5",
      section: "theme",
      text: "The commute still sounded long, though it seemed to take up less of the day.",
      sourceMessageIds: ["kabir-w4-fri-01"],
      topicKey: "commute_still_long",
      topicLabel: "The commute",
    },
    {
      id: "kw6",
      section: "helpful",
      text: "Starting with the walk instead of the inbox.",
      sourceMessageIds: ["kabir-w4-mon-01"],
      topicKey: "morning_walk",
      topicLabel: "Morning walk",
    },
    {
      id: "kw7",
      section: "step",
      text: "If next week has room for one small thing, you already named it: keep the offline cutoff.",
      sourceMessageIds: ["kabir-w4-tue-01"],
      topicKey: "small_step",
      topicLabel: "Small step",
    },
    { id: "kw8", section: "closing", text: "— Wysa", sourceMessageIds: [] },
  ],
};

function fingerprint(messages: ChatMessage[]): string {
  return messages
    .filter((m) => m.sender === "user")
    .map((m) => `${m.id}:${m.text}`)
    .join("|");
}

function applyExclusions(fixture: CuratedFixture, exclusions: string[]): CuratedFixture {
  const excluded = new Set(exclusions);
  const filterItem = <T extends { key: string }>(item: T) => !excluded.has(item.key);
  return {
    extraction: {
      ...fixture.extraction,
      themes: fixture.extraction.themes.filter(filterItem),
      helpful: fixture.extraction.helpful.filter(filterItem),
      faded: fixture.extraction.faded?.filter(filterItem),
      smallStep: excluded.has("small_step") ? undefined : fixture.extraction.smallStep,
      focusOptions: fixture.extraction.focusOptions?.filter(filterItem),
      reflectionQuestion: excluded.has("reflection_question")
        ? undefined
        : fixture.extraction.reflectionQuestion,
    },
    lines: fixture.lines.filter((line) => !line.topicKey || !excluded.has(line.topicKey)),
  };
}

/**
 * Returns a hand-written sample letter only when the chat is identical to the
 * untouched demo transcript. Any reviewer edit falls through to the grounded
 * offline extractor/composer so edits always affect the output.
 */
export function getCuratedSample(
  userId: string,
  period: Period,
  week: number | undefined,
  currentMessages: ChatMessage[],
  exclusions: string[],
  dateRange: string,
  title?: string
): { extraction: Extraction; letter: Letter } | null {
  const user = getUserById(userId);
  if (!user) return null;

  let fixture: CuratedFixture | null = null;
  if (userId === "ananya" && period === "weekly") fixture = ANANYA_WEEKLY;
  if (userId === "kabir" && period === "monthly") fixture = KABIR_MONTHLY;
  if (userId === "kabir" && period === "weekly" && week === 4) fixture = KABIR_WEEK4;
  if (!fixture) return null;

  const expected = user.messages.filter((m) =>
    period === "monthly" ? true : m.week === (week ?? 1)
  );
  if (fingerprint(expected) !== fingerprint(currentMessages)) return null;

  const filtered = applyExclusions(fixture, exclusions);
  return {
    extraction: filtered.extraction,
    letter: {
      title: title ?? (period === "weekly" ? "A letter about your week" : "A letter about your month"),
      dateRange,
      lines: filtered.lines,
      generatedBy: "sample",
    },
  };
}
