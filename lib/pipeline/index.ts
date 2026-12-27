import { getUserById, MONTH_LABEL, WEEK_LABELS } from "@/lib/data/demoUsers";
import { llmConfigOrNull } from "@/lib/pipeline/extract";
import {
  extractOffline,
  extractWithLlm,
  isTooLittleData,
} from "@/lib/pipeline/extract";
import { checkSafety, buildCheckInCard } from "@/lib/pipeline/safety";
import { checkLineSupportWithLlm, unsupportedLineFeedback } from "@/lib/pipeline/support";
import { getCuratedSample } from "@/lib/samples";
import type {
  ChatMessage,
  Extraction,
  Letter,
  PipelineRequest,
  ReportTrace,
  SupportCheck,
  ValidatorResult,
} from "@/lib/types";
import { buildHonestNote, writeOffline, writeWithLlm, type LetterContext } from "@/lib/pipeline/write";
import { scrubExtraction, validateLetter } from "@/lib/pipeline/validate";

const SAMPLE_SUPPORT_NOTE =
  "Sample mode — plain-language LLM support check not run. Mechanical grounding checks still apply to every line.";

export function getDateRange(userId: string, period: "weekly" | "monthly", week?: number): string {
  if (period === "monthly") return MONTH_LABEL;
  const user = getUserById(userId);
  if (user && user.weeksAvailable > 1 && week && WEEK_LABELS[week]) return WEEK_LABELS[week];
  return "Monday – Sunday · This week";
}

function sampleResult(
  request: PipelineRequest,
  context: LetterContext,
  dateRange: string,
  sampleReason: string,
  safety: ReportTrace["safety"]
): Pick<ReportTrace, "mode" | "sampleReason" | "sampleCurated" | "extraction" | "letter" | "validator"> {
  const curated = getCuratedSample(
    request.userId,
    request.period,
    request.week,
    request.messages,
    request.excludedTopics,
    dateRange,
    request.period === "weekly" ? "A letter about your week" : "A letter about your month"
  );

  let extraction: Extraction;
  let letter: Letter;
  let sampleCurated = false;
  if (curated) {
    extraction = curated.extraction;
    letter = curated.letter;
    sampleCurated = true;
  } else {
    extraction = extractOffline(request.messages, request.period, request.excludedTopics);
    letter = writeOffline(extraction, context);
  }

  // Guarantee that even Sample mode passes the same mechanical validator gates.
  const validation = validateLetter(letter, extraction, request.messages, safety);
  validation.supportCheck = { method: "unavailable", results: [], note: SAMPLE_SUPPORT_NOTE };
  if (!validation.passed) {
    const scrubbed = scrubExtraction(extraction);
    letter = writeOffline(scrubbed, context);
    extraction = scrubbed;
    const recheck = validateLetter(letter, extraction, request.messages, safety);
    recheck.fallbackUsed = true;
    recheck.fallbackReason = "Sample fallback scrubbed after validator check";
    recheck.supportCheck = { method: "unavailable", results: [], note: SAMPLE_SUPPORT_NOTE };
    return { mode: "sample", sampleReason, sampleCurated: false, extraction, letter, validator: recheck };
  }
  return { mode: "sample", sampleReason, sampleCurated, extraction, letter, validator: validation };
}

/**
 * Full pipeline:
 * 1. Deterministic safety gate (no LLM, no recap on risk).
 * 2. Too-little-data gate (honest short note).
 * 3. LLM extraction -> JSON with sourceMessageIds.
 * 4. LLM letter from JSON only -> structured lines with sourceMessageIds.
 * 5. Mechanical validator -> retry once -> deterministic fallback.
 * 6. Plain-language LLM support check (each line vs. only its cited messages)
 *    -> retry with plain-language feedback -> deterministic fallback.
 */
export async function runPipeline(request: PipelineRequest): Promise<ReportTrace> {
  const dateRange = getDateRange(request.userId, request.period, request.week);
  const user = getUserById(request.userId);
  const firstName = user?.firstName ?? "friend";
  const context: LetterContext = {
    firstName,
    dateRange,
    period: request.period,
    exclusions: request.excludedTopics,
  };
  const generatedAt = new Date().toISOString();

  // Stage 1 — safety first, before any LLM call.
  const safety = checkSafety(request.messages);
  if (safety.status === "flag") {
    return {
      userId: request.userId,
      period: request.period,
      week: request.week,
      mode: "sample",
      sampleReason: "Safety gate stopped the pipeline — deterministic check-in, no AI recap",
      provider: undefined,
      model: undefined,
      safety,
      checkIn: buildCheckInCard(),
      tooLittleData: false,
      extraction: null,
      letter: null,
      validator: {
        passed: true,
        attempts: 0,
        issues: [],
        fallbackUsed: false,
        fallbackReason: "Not run — safety gate short-circuited before extraction",
        supportCheck: { method: "unavailable", results: [], note: "No letter written." },
      },
      excludedTopics: request.excludedTopics,
      generatedAt,
      dateRange,
    };
  }

  const userMessages = request.messages.filter((m) => m.sender === "user");

  // Too little data — short honest note instead of insights.
  if (isTooLittleData(request.messages, request.period)) {
    return {
      userId: request.userId,
      period: request.period,
      week: request.week,
      mode: "sample",
      sampleReason: "Too little chat data — deterministic honest note, no AI recap",
      safety,
      checkIn: null,
      tooLittleData: true,
      extraction: null,
      letter: buildHonestNote(firstName, dateRange, request.period, userMessages.map((m) => m.id)),
      validator: {
        passed: true,
        attempts: 0,
        issues: [],
        fallbackUsed: false,
        fallbackReason: "Not run — no insights generated",
        supportCheck: { method: "unavailable", results: [], note: "No insights generated." },
      },
      excludedTopics: request.excludedTopics,
      generatedAt,
      dateRange,
    };
  }

  const config = request.forceSample ? null : llmConfigOrNull();
  if (!config) {
    const sampleReason = request.forceSample
      ? "Sample forced from reviewer panel — no LLM called"
      : "No server-side LLM API key configured — pre-generated sample letter";
    return {
      userId: request.userId,
      period: request.period,
      week: request.week,
      safety,
      checkIn: null,
      tooLittleData: false,
      excludedTopics: request.excludedTopics,
      generatedAt,
      dateRange,
      ...sampleResult(request, context, dateRange, sampleReason, safety),
    };
  }

  // Stage 2 & 3 — LLM extraction, then LLM letter from JSON only.
  let extraction: Extraction;
  let letter: Letter;
  let validator: ValidatorResult = {
    passed: false,
    attempts: 0,
    issues: [],
    fallbackUsed: false,
  };

  try {
    extraction = await extractWithLlm(
      config,
      request.messages,
      request.period,
      request.excludedTopics
    );
    letter = await writeWithLlm(config, extraction, context);
    validator = validateLetter(letter, extraction, request.messages, safety, 1);

    if (!validator.passed) {
      const feedback = validator.issues.map((i) => `- [${i.rule}] ${i.detail}`).join("\n");
      letter = await writeWithLlm(config, extraction, { ...context, retryFeedback: feedback });
      validator = validateLetter(letter, extraction, request.messages, safety, 2);
    }

    if (!validator.passed) {
      const scrubbed = scrubExtraction(extraction);
      letter = writeOffline(scrubbed, context);
      validator = validateLetter(letter, scrubbed, request.messages, safety, 2);
      validator.fallbackUsed = true;
      validator.fallbackReason =
        "Validator rejected LLM drafts twice — deterministic letter built from extraction JSON";
      validator.supportCheck = {
        method: "unavailable",
        results: [],
        note: "Plain-language support check skipped; deterministic fallback letter is built from extraction JSON only.",
      };
      extraction = scrubbed;
      return llmTrace(request, config, safety, extraction, letter, validator, dateRange, generatedAt);
    }

    // Stage 6 — independent plain-language support check (second LLM check).
    let support: SupportCheck = await checkLineSupportWithLlm(config, letter, request.messages);

    if (support.method === "llm" && support.results.some((r) => !r.supported)) {
      const feedback = unsupportedLineFeedback(support);
      letter = await writeWithLlm(config, extraction, {
        ...context,
        retryFeedback: `A plain-language support check found these lines were not supported by their cited messages. Rewrite them so every claim stays within the cited messages:\n${feedback}`,
      });
      validator = validateLetter(letter, extraction, request.messages, safety, 3);
      if (validator.passed) {
        support = await checkLineSupportWithLlm(config, letter, request.messages);
      }
    }

    const mustFallBack =
      !validator.passed ||
      support.method === "error" ||
      (support.method === "llm" && support.results.some((r) => !r.supported));

    if (mustFallBack) {
      const scrubbed = scrubExtraction(extraction);
      letter = writeOffline(scrubbed, context);
      validator = validateLetter(letter, scrubbed, request.messages, safety, validator.attempts);
      validator.fallbackUsed = true;
      validator.fallbackReason =
        support.method === "error"
          ? "Plain-language support check errored — deterministic letter built from extraction JSON"
          : "Plain-language support check found unsupported lines — deterministic letter built from extraction JSON";
      validator.supportCheck = {
        ...support,
        note:
          support.note ??
          "Fallback letter was not re-checked by the LLM; it is constructed deterministically from extraction labels and source IDs.",
      };
      extraction = scrubbed;
    } else {
      validator.supportCheck = support;
    }

    return llmTrace(request, config, safety, extraction, letter, validator, dateRange, generatedAt);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown LLM error";
    return {
      userId: request.userId,
      period: request.period,
      week: request.week,
      safety,
      checkIn: null,
      tooLittleData: false,
      excludedTopics: request.excludedTopics,
      generatedAt,
      dateRange,
      ...sampleResult(
        request,
        context,
        dateRange,
        `LLM call failed (${reason.slice(0, 140)}) — showing clearly labelled sample`,
        safety
      ),
    };
  }
}

function llmTrace(
  request: PipelineRequest,
  config: NonNullable<ReturnType<typeof llmConfigOrNull>>,
  safety: ReportTrace["safety"],
  extraction: Extraction,
  letter: Letter,
  validator: ValidatorResult,
  dateRange: string,
  generatedAt: string
): ReportTrace {
  return {
    userId: request.userId,
    period: request.period,
    week: request.week,
    mode: "llm",
    provider: config.provider,
    model: config.model,
    safety,
    checkIn: null,
    tooLittleData: false,
    extraction,
    letter,
    validator,
    excludedTopics: request.excludedTopics,
    generatedAt,
    dateRange,
  };
}
