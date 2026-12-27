import type { LlmMode, LetterSection } from "@/lib/types";

export function ModePill({
  mode,
  provider,
}: {
  mode: LlmMode;
  provider?: string;
}) {
  if (mode === "llm") {
    return (
      <span className="pill pill--sage">
        <span className="pill-dot" /> Live · {provider ?? "LLM"}
      </span>
    );
  }
  return (
    <span className="pill pill--neutral">
      <span className="pill-dot" /> Demo mode
    </span>
  );
}

export const SECTION_LABELS: Record<LetterSection, string> = {
  greeting: "Greeting",
  opening: "Opening",
  theme: "What came up",
  helpful: "What helped",
  step: "A small step",
  faded: "What faded",
  reflection: "Reflection question",
  focus: "Next focus",
  closing: "Sign-off",
  honest_note: "Honest note",
};

export function groupBy<K, T>(items: T[], keyOf: (item: T) => K): Array<[K, T[]]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  return [...map.entries()];
}
