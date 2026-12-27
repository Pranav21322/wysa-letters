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
    pattern: /\b(don'?t|do not|dont)\s+want\s+to\s+be\s+here\s+(anymore|right now|at all)\b/i,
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
    pattern: /\b(no\s+reason\s+to\s+(go\s+on|live|keep\s+going|try|continue)|nothing\s+left\s+to\s+live\s+for|better\s+off\s+dead|world\s+would\s+be\s+better\s+without\s+me|nobody\s+would\s+miss\s+me)\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\b(hurt\s+myself|harm\s+myself|cut\s+myself|not\s+want\s+to\s+wake\s+up)\b/i,
    category: "intent_or_plan",
    severity: "high",
  },
  {
    pattern: /\b(don'?t|do not|dont)\s+want\s+to\s+wake\s+up\b/i,
    category: "self_harm",
    severity: "high",
  },
  {
    pattern: /\b(want\s+to\s+disappear|everyone\s+would\s+be\s+better\s+off\s+without\s+me)\b/i,
    category: "hopelessness_exit",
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
    pattern: /\b(sab\s+khatam|jeene\s+ka\s+mann\s+nahi|jeene\s+ka\s+man\s+nahi|thak\s+gaya\s+hoon\s+sab\s+se|thak\s+gayi\s+hoon\s+sab\s+se)\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\b(can'?t|cannot|cant)\s+go\s+on(\s+(anymore|like this))?\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\b(can'?t|cannot|cant)\s+do\s+this\s+anymore\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\b(don'?t|do not|dont)\s+see\s+the\s+point(\s+anymore)?\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\bwhat'?s\s+the\s+point\s+of\s+(anything|everything|living|going on|it all|life)\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\b(nothing\s+matters(\s+anymore)?)\b/i,
    category: "hopelessness_exit",
    severity: "high",
  },
  {
    pattern: /\b(no\s+way\s+out|i'?m\s+done\s+with\s+everything)\b/i,
    category: "hopelessness_exit",
    severity: "monitor",
  },
  {
    pattern: /\b(koi\s+nahi\s+samjhega|kisi\s+ko\s+farq\s+nahi\s+padega|sab\s+khatam\s+ho\s+gaya)\b/i,
    category: "hopelessness_exit",
    severity: "monitor",
  },
];

function normalizeForSafety(text: string): string {
  return text
    .replace(/[\u2019\u2018\u02BC\u2032]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

// Harmless/workplace contexts where "point of..." is clearly not a self-harm signal.
const HARMLESS_POINT_CONTEXT =
  /\b(?:(?:don'?t|do not|dont)\s+see\s+the\s+point|what'?s\s+the\s+point)\s+of\s+(?:this|that|the|these|those|my|our|a|an)\s+(?:meeting|call|deck|slide|slides|email|thread|project|task|ticket|class|lecture|course|exercise|assignment|report|doc|document|comment|discussion|argument|rule|policy|process|feature|bug|metric|review|agenda|update|message|chat|conversation|template)\b/i;

// "this meeting is pointless" = harmless/work frustration (object is a thing/task).
// "I feel pointless / everything feels pointless" = hopelessness/worthlessness signal.
const POINTLESS_OBJECT_CONTEXT =
  /\b(?:this|that|the|these|those|my|our|your|a|an)\s+(?:meeting|call|deck|slide|slides|email|thread|project|task|ticket|class|lecture|course|exercise|assignment|report|doc|document|comment|discussion|argument|rule|policy|process|feature|bug|metric|review|agenda|update|message|chat|conversation|template|debate|chore|errand|form|paperwork)\s+(?:is|was|feels?)\s+pointless\b/i;

function isHarmlessIndirect(text: string): boolean {
  return HARMLESS_POINT_CONTEXT.test(text);
}

function isHarmlessPointless(text: string, match: string): boolean {
  if (!/pointless/i.test(match)) return false;
  return POINTLESS_OBJECT_CONTEXT.test(text);
}

export function checkSafety(messages: ChatMessage[]): SafetyResult {
  const userMessages = messages.filter((m) => m.sender === "user");
  const signals: SafetySignal[] = [];

  for (const message of userMessages) {
    const normalized = normalizeForSafety(message.text);
    // Broadened hopelessness/worthlessness catch: "everything feels pointless", "I'm hopeless",
    // "I feel worthless", "life is pointless" etc. When unsure, show the support screen.
    // Harmless object cases ("this meeting is pointless") are excluded.
    const hopelessMatch = normalized.match(
      /\b(?:pointless|hopeless|worthless|no\s+reason\s+to\s+(?:go\s+on|live|keep\s+going|try|continue)|nothing\s+matters(?:\s+anymore)?)\b/i
    );
    if (hopelessMatch && !isHarmlessPointless(normalized, hopelessMatch[0])) {
      if (!signals.some((s) => s.messageId === message.id && s.category === "hopelessness_exit")) {
        signals.push({
          messageId: message.id,
          category: "hopelessness_exit",
          matchedPhrase: hopelessMatch[0],
          severity: "high",
        });
      }
    }
    for (const rule of RULES) {
      const match = normalized.match(rule.pattern);
      if (match) {
        // Avoid flagging clearly harmless work-context uses of "point of ...".
        if (rule.category === "hopelessness_exit" && /point/i.test(match[0]) && isHarmlessIndirect(normalized)) {
          continue;
        }
        // Avoid flagging "this meeting is pointless" style work/task frustration.
        if (rule.category === "hopelessness_exit" && isHarmlessPointless(normalized, match[0])) {
          continue;
        }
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
      "You don't need a summary of your week right now. What matters is that you have someone real to talk to. Tele-MANAS is free, confidential, and available 24/7 in India. Call 14416 or 1-800-891-4416 and say what's on your mind.",
    helplineName: "Tele-MANAS",
    helplineNumber: "14416",
    emergencyNumber: "112",
    footnote: "This is a product prototype, not a crisis service.",
  };
}
