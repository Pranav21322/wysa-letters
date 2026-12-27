/**
 * Server-side only LLM adapter. Never import this from a Client Component.
 * API keys are read from process.env and never sent to the browser.
 */

export interface LlmConfig {
  provider: "anthropic" | "openai";
  model: string;
  apiKey: string;
}

export function getLlmConfig(): LlmConfig | null {
  if (typeof window !== "undefined") return null;

  const anthropicKey = process.env.ANTHROPIC_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const preferred = process.env.WYSA_LLM_PROVIDER?.trim().toLowerCase();

  if (preferred === "anthropic" && anthropicKey) {
    return {
      provider: "anthropic",
      model: process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-5",
      apiKey: anthropicKey,
    };
  }
  if (preferred === "openai" && openaiKey) {
    return {
      provider: "openai",
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      apiKey: openaiKey,
    };
  }
  if (anthropicKey) {
    return {
      provider: "anthropic",
      model: process.env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-4-5",
      apiKey: anthropicKey,
    };
  }
  if (openaiKey) {
    return {
      provider: "openai",
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      apiKey: openaiKey,
    };
  }
  return null;
}

async function callAnthropic(
  config: LlmConfig,
  system: string,
  userPrompt: string,
  temperature: number
): Promise<string> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": config.apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 2400,
      temperature,
      system,
      messages: [{ role: "user", content: userPrompt }],
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Anthropic ${response.status}: ${detail.slice(0, 180)}`);
  }
  const data = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = data.content
    ?.filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("\n");
  if (!text) throw new Error("Anthropic returned no text content");
  return text;
}

async function callOpenAI(
  config: LlmConfig,
  system: string,
  userPrompt: string,
  temperature: number
): Promise<string> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: userPrompt },
      ],
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`OpenAI ${response.status}: ${detail.slice(0, 180)}`);
  }
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("OpenAI returned no text content");
  return text;
}

export async function completeJson(
  config: LlmConfig,
  system: string,
  userPrompt: string,
  temperature = 0.2
): Promise<unknown> {
  const raw =
    config.provider === "anthropic"
      ? await callAnthropic(config, system, userPrompt, temperature)
      : await callOpenAI(config, system, userPrompt, temperature);

  // Strip accidental markdown fences before parsing.
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  return JSON.parse(cleaned);
}
