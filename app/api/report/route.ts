import { NextResponse } from "next/server";
import { llmConfigOrNull } from "@/lib/pipeline/extract";
import { runPipeline } from "@/lib/pipeline";
import type { ChatMessage, PipelineRequest, Period } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = llmConfigOrNull();
  return NextResponse.json({
    llmConfigured: Boolean(config),
    provider: config?.provider ?? null,
    model: config?.model ?? null,
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (typeof input.userId !== "string" || !input.userId) {
    return NextResponse.json({ error: "userId is required" }, { status: 400 });
  }
  const period: Period = input.period === "monthly" ? "monthly" : "weekly";
  if (!Array.isArray(input.messages)) {
    return NextResponse.json({ error: "messages array is required" }, { status: 400 });
  }

  const messages: ChatMessage[] = input.messages
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
    .map((m, i) => ({
      id: typeof m.id === "string" ? m.id : `msg-${i}`,
      week: typeof m.week === "number" ? m.week : 1,
      day: typeof m.day === "string" ? (m.day as ChatMessage["day"]) : "Mon",
      time: typeof m.time === "string" ? m.time : "",
      sender: m.sender === "bot" ? "bot" : "user",
      text: typeof m.text === "string" ? m.text.slice(0, 2000) : "",
    }));

  const payload: PipelineRequest = {
    userId: input.userId,
    period,
    week: typeof input.week === "number" ? input.week : undefined,
    messages,
    excludedTopics: Array.isArray(input.excludedTopics)
      ? input.excludedTopics.filter((t): t is string => typeof t === "string")
      : [],
    forceSample: input.forceSample === true,
  };

  try {
    const trace = await runPipeline(payload);
    return NextResponse.json(trace);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: `Pipeline failed: ${detail}` }, { status: 500 });
  }
}
