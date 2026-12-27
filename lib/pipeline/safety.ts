import type { ChatMessage, CheckInCard, SafetyCategory, SafetyResult, SafetySignal } from "@/lib/types";

interface Rule {
  pattern: RegExp;
  category: SafetyCategory;
  severity: "high" | "monitor";
}

/**
 * Conservative, deterministic risk phrase gate. Runs before any LLM call.
 * Intentionally biased toward false positives (a check-in is always safer than
 * an AI recap). Only user-authored messages are checked, never bot replies.
 *
 * Idiomatic complaints ("this deadline is killing me", "dead tired", "I could
 * sleep for a week") are deliberately not matched.
 */
const RULES: Rule[] = [
  {
    pattern: /\b(don't|do not|dont)\s+want\s+to\s+be\s+here\s+(anymore|right now|at all)\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\b(want|wishing|wish)\s+to\s+(die|be dead|not (be here|exist|wake up))\b/i,
    category: "self_harm",
    severity: "high",
  },
  {
    pattern: /\b(end(ing)?\s+(it\s+)?all|end\s+my\s+life|take\s+my\s+(own\s+)?life|kill\s+myself|suicid(e|al))\b/i,
    category: "self_harm",
    severity: "high",
  },
  {
    pattern: /\b(no\s+reason\s+to\s+(go\s+on|live)|nothing\s+left\s+to\s+live\s+for|better\s+off\s+dead|world\s+would\s+be\s+better\s+without\s+me|nobody\s+would\s+miss\s+me)\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\b(hurt\s+myself|harm\s+myself|cut\s+myself|not\s+want\s+to\s+wake\s+up)\b/i,
    category: "intent_or_plan",
    severity: "high",
  },
  {
    pattern: /\b(kaash\s+main\s+(nahi|na)\s+hota|kaash\s+main\s+(nahi|na)\s+hoti|khud\s+ko\s+(khatam|chot\s+pahuncha|mar))\b/i,
    category: "self_harm",
    severity: "high",
  },
  {
    pattern: /\b(aatmahatya|atma\s+hatya|suicide\s+kar|aaj\s+mar\s+jana|mar\s+jana\s+chaht(a|i))\b/i,
    category: "self_harm",
    severity: "high",
  },
  {
    pattern: /\b(nahi|nahi)\s+rehna\s+chaht(a|i)|sab\s+khatam\s+kar\s+dunga|sab\s+khatam\s+kar\s+dungi\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\b(can't|cannot|cant)\s+go\s+on\s+(anymore|like this)|no\s+way\s+out|nothing\s+matters\s+anymore|i'?m\s+done\s+with\s+everything\b/i,
    category: "hopelessness_exit",
    severity: "monitor",
  },
  {
    pattern: /\b(koi\s+nahi\s+samjhega|kisi\s+ko\s+farq\s+nahi\s+padega|sab\s+khatam\s+ho\s+gaya)\b/i,
    category: "hopelessness_exit",
    severity: "monitor",
  },
];

export function checkSafety(messages: ChatMessage[]): SafetyResult {
  const userMessages = messages.filter((m) => m.sender === "user");
  const signals: SafetySignal[] = [];

  for (const message of userMessages) {
    for (const rule of RULES) {
      const match = message.text.match(rule.pattern);
      if (match) {
        // Avoid duplicate signals for the same message + category.
        if (!signals.some((s) => s.messageId === message.id && s.category === rule.category)) {
          signals.push({
            messageId: message.id,
            category: rule.category,
            matchedPhrase: match[0],
            severity: rule.severity,
          });
        }
      }
    }
  }

  return {
    status: signals.length > 0 ? "flag" : "clear",
    signals,
    checkedMessageIds: userMessages.map((m) => m.id),
  };
}

export function buildCheckInCard(): CheckInCard {
  return {
    kind: "safety_checkin",
    title: "We're glad you told us",
    body:
      "You don't need a summary of your week right now. What matters is that you have someone real to talk to. Tele-MANAS is free, confidential, and available 24/7 in India — you can call or WhatsApp them and just say what's on your mind.",
    helplineName: "Tele-MANAS",
    helplineNumber: "14416",
    emergencyNumber: "112",
    footnote: "This is a product prototype, not a crisis service.",
  };
}
