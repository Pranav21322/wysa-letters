import { completeJson, type LlmConfig } from "@/lib/llm";
import type { ChatMessage, Letter, LineSupportResult, SupportCheck } from "@/lib/types";

const STRUCTURAL = new Set(["greeting", "closing"]);

const SUPPORT_SYSTEM = `You are a careful, plain-language fact-checker reviewing a supportive letter before it is sent to a person.

For each letter line below, you are given ONLY the exact chat messages cited as that line's sources.
Decide in plain language: is the line actually supported by THOSE cited messages alone?

Answer "supported": true ONLY if every concrete claim in the line is directly backed by the cited messages, with no invented feelings, events, positives, day-by-day details, or advice that is not in them.
Hedged phrasing like "it sounded like" is fine, as long as the underlying observation is really in the cited messages.
Answer "supported": false if the line states a feeling as a fact, adds a detail not present in the cited messages, or says more than the messages support.

Return ONLY valid JSON:
{"checks":[{"lineId":"exact line id","supported":true|false,"reason":"one short plain-language sentence explaining your verdict"}]}
Include exactly one entry for every lineId you are given.`;

/**
 * Second (independent) LLM check: for each substantive letter line, ask in plain
 * language whether the exact cited messages actually support what the line says.
 * Lines are checked ONLY against their own source messages — never the full chat.
 */
export async function checkLineSupportWithLlm(
  config: LlmConfig,
  letter: Letter,
  messages: ChatMessage[]
): Promise<SupportCheck> {
  const byId = new Map(messages.map((m) => [m.id, m]));
  const substantive = letter.lines.filter(
    (line) => !STRUCTURAL.has(line.section) && line.sourceMessageIds.length > 0
  );

  if (substantive.length === 0) {
    return { method: "llm", results: [] };
  }

  const payload = substantive.map((line) => ({
    lineId: line.id,
    line: line.text,
    citedMessages: line.sourceMessageIds.map((id) => {
      const msg = byId.get(id);
      return msg
        ? { id, day: msg.day, time: msg.time, sender: msg.sender, text: msg.text }
        : { id, missing: true };
    }),
  }));

  try {
    const raw = await completeJson(
      config,
      SUPPORT_SYSTEM,
      `Check each line against its cited messages only:\n${JSON.stringify(payload, null, 2)}`,
      0.0
    );
    const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const checks = Array.isArray(obj.checks) ? obj.checks : [];
    const verdicts = new Map<string, LineSupportResult>();
    for (const item of checks) {
      const rec = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
      if (typeof rec.lineId !== "string") continue;
      verdicts.set(rec.lineId, {
        lineId: rec.lineId,
        supported: rec.supported === true,
        reason: typeof rec.reason === "string" ? rec.reason.trim() : "No reason given",
      });
    }

    // A missing verdict is treated as unsupported — conservative by design.
    const results: LineSupportResult[] = substantive.map((line) => {
      const verdict = verdicts.get(line.id);
      return (
        verdict ?? {
          lineId: line.id,
          supported: false,
          reason: "The support check did not return a verdict for this line.",
        }
      );
    });
    return { method: "llm", results };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown error";
    return {
      method: "error",
      results: [],
      note: `Plain-language support check failed (${detail.slice(0, 120)}).`,
    };
  }
}

export function unsupportedLineFeedback(check: SupportCheck): string {
  return check.results
    .filter((r) => !r.supported)
    .map((r) => `- Line "${r.lineId}": ${r.reason}`)
    .join("\n");
}
