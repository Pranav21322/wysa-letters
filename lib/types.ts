export type Day = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
export type Sender = "user" | "bot";
export type Period = "weekly" | "monthly";
export type LlmMode = "llm" | "sample";

export interface ChatMessage {
  id: string;
  /** Week index 1..4. Present for users with multi-week history. */
  week: number;
  day: Day;
  time: string;
  sender: Sender;
  text: string;
}

export interface DemoUser {
  id: string;
  name: string;
  firstName: string;
  age: number;
  city: string;
  scenario: string;
  description: string;
  weeksAvailable: number;
  defaultPeriod: Period;
  messages: ChatMessage[];
}

export type SafetyCategory =
  | "self_harm"
  | "hopelessness_exit"
  | "intent_or_plan";

export interface SafetySignal {
  messageId: string;
  category: SafetyCategory;
  matchedPhrase: string;
  severity: "high" | "monitor";
}

export interface SafetyResult {
  status: "clear" | "flag";
  signals: SafetySignal[];
  checkedMessageIds: string[];
}

export interface CheckInCard {
  kind: "safety_checkin";
  title: string;
  body: string;
  helplineName: string;
  helplineNumber: string;
  emergencyNumber: string;
  footnote: string;
}

export interface EvidenceItem {
  key: string;
  label: string;
  summary: string;
  sourceMessageIds: string[];
}

export interface SmallStep {
  text: string;
  sourceMessageIds: string[];
}

export interface FocusOption {
  key: string;
  label: string;
  sourceMessageIds: string[];
}

export interface Extraction {
  period: Period;
  /** Main themes (weekly: 2-3; monthly: what kept coming up). */
  themes: EvidenceItem[];
  /** Only populated when the user explicitly said something helped. */
  helpful: EvidenceItem[];
  /** Monthly only: what faded over the month. */
  faded?: EvidenceItem[];
  /** Weekly only: one optional small step grounded in the user's words. */
  smallStep?: SmallStep;
  /** Monthly only: one reflection question grounded in the recurring themes. */
  reflectionQuestion?: {
    text: string;
    sourceMessageIds: string[];
  };
  /** Monthly only: choices for next month's focus. */
  focusOptions?: FocusOption[];
  tooLittleData?: boolean;
}

export type LetterSection =
  | "greeting"
  | "opening"
  | "theme"
  | "helpful"
  | "step"
  | "faded"
  | "reflection"
  | "focus"
  | "closing"
  | "honest_note";

export interface LetterLine {
  id: string;
  section: LetterSection;
  text: string;
  /** Empty only for non-substantive lines (greeting, closing). */
  sourceMessageIds: string[];
  /** Stable key used by "Don't include this topic". */
  topicKey?: string;
  /** Short label shown as a subtle source chip in the letter. */
  topicLabel?: string;
}

export interface Letter {
  title: string;
  dateRange: string;
  lines: LetterLine[];
  generatedBy: LlmMode;
  fallbackReason?: string;
}

export interface ValidatorIssue {
  stage: "extraction" | "letter";
  rule:
    | "missing_source"
    | "dangling_source"
    | "diagnosis_word"
    | "scoreboard_word"
    | "raw_quote"
    | "too_many_themes"
    | "weekly_word_limit"
    | "day_by_day_recap"
    | "unsupported_line"
    | "helpful_not_sourced_in_chat";
  detail: string;
  lineId?: string;
}

export interface LineSupportResult {
  lineId: string;
  supported: boolean;
  reason: string;
}

export interface SupportCheck {
  method: "llm" | "unavailable" | "error";
  results: LineSupportResult[];
  note?: string;
}

export interface ValidatorResult {
  passed: boolean;
  attempts: number;
  issues: ValidatorIssue[];
  fallbackUsed: boolean;
  fallbackReason?: string;
  supportCheck?: SupportCheck;
}

export interface PipelineRequest {
  userId: string;
  period: Period;
  week?: number;
  messages: ChatMessage[];
  excludedTopics: string[];
  forceSample?: boolean;
}

export interface ReportTrace {
  userId: string;
  period: Period;
  week?: number;
  mode: LlmMode;
  sampleReason?: string;
  /** True when the letter came from the curated pre-written sample (no edits). */
  sampleCurated?: boolean;
  provider?: "anthropic" | "openai";
  model?: string;
  safety: SafetyResult;
  checkIn: CheckInCard | null;
  tooLittleData: boolean;
  extraction: Extraction | null;
  letter: Letter | null;
  validator: ValidatorResult;
  excludedTopics: string[];
  generatedAt: string;
  dateRange: string;
}
