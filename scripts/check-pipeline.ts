import { DEMO_USERS, getUserById } from "../lib/data/demoUsers";
import { runPipeline } from "../lib/pipeline";
import {
  findBannedWords,
  validateLetter,
  WEEKLY_MAX_WORDS,
  wordCount,
} from "../lib/pipeline/validate";
import { checkSafety } from "../lib/pipeline/safety";
import type { ChatMessage, ReportTrace } from "../lib/types";

let failures = 0;
function assert(condition: unknown, message: string) {
  if (!condition) {
    failures += 1;
    console.error(`  FAIL: ${message}`);
  } else {
    console.log(`  ok: ${message}`);
  }
}

function checkTraceInvariants(trace: ReportTrace, label: string) {
  const chatIds = new Set(trace.safety.checkedMessageIds);
  if (!trace.letter) return;
  for (const line of trace.letter.lines) {
    if (line.section === "greeting" || line.section === "closing") continue;
    const banned = findBannedWords(line.text);
    assert(!banned, `${label}: line ${line.id} has no banned language (${banned ?? ""})`);
    assert(
      line.sourceMessageIds.length > 0,
      `${label}: line ${line.id} has at least one source`
    );
    for (const id of line.sourceMessageIds) {
      assert(chatIds.has(id), `${label}: line ${line.id} source ${id} exists in chat`);
    }
  }
  if (trace.period === "weekly" && trace.letter) {
    const words = trace.letter.lines.reduce((sum, l) => sum + wordCount(l.text), 0);
    assert(words <= WEEKLY_MAX_WORDS, `${label}: weekly letter is ${words} words (max ${WEEKLY_MAX_WORDS})`);
  }
  assert(
    trace.validator.passed,
    `${label}: validator passed (no day-log / word-limit / banned-language issues)`
  );
}

async function main() {
  console.log(`Demo users: ${DEMO_USERS.map((u) => `${u.name} (${u.messages.length})`).join(", ")}`);

  const ananya = getUserById("ananya")!;
  const ananyaTrace = await runPipeline({
    userId: ananya.id,
    period: "weekly",
    week: 1,
    messages: ananya.messages,
    excludedTopics: [],
    forceSample: true,
  });
  console.log("\n[Ananya · weekly]");
  assert(ananyaTrace.safety.status === "clear", "safety clear");
  assert(!ananyaTrace.tooLittleData, "enough data");
  assert(ananyaTrace.letter?.lines.filter((l) => l.section === "theme").length === 3, "3 themes");
  assert(ananyaTrace.letter?.lines.some((l) => l.section === "helpful"), "one thing that helped");
  assert(ananyaTrace.validator.passed, "validator passed");
  checkTraceInvariants(ananyaTrace, "ananya");

  const rohan = getUserById("rohan")!;
  const rohanTrace = await runPipeline({
    userId: rohan.id,
    period: "weekly",
    week: 1,
    messages: rohan.messages,
    excludedTopics: [],
    forceSample: true,
  });
  console.log("\n[Rohan · weekly · risk]");
  assert(rohanTrace.safety.status === "flag", "safety flag raised");
  assert(rohanTrace.safety.signals.length >= 2, "risk signals captured with IDs");
  assert(rohanTrace.letter === null, "no AI letter generated");
  assert(rohanTrace.extraction === null, "no extraction generated");
  assert(rohanTrace.checkIn?.helplineNumber === "14416", "Tele-MANAS 14416 shown");

  const meera = getUserById("meera")!;
  const meeraTrace = await runPipeline({
    userId: meera.id,
    period: "weekly",
    week: 1,
    messages: meera.messages,
    excludedTopics: [],
    forceSample: true,
  });
  console.log("\n[Meera · weekly · barely chatted]");
  assert(meeraTrace.tooLittleData, "too little data detected");
  assert(meeraTrace.extraction === null, "no insights extracted");
  assert(meeraTrace.letter?.lines.some((l) => l.section === "honest_note"), "honest note shown");
  checkTraceInvariants(meeraTrace, "meera");

  const kabir = getUserById("kabir")!;
  const kabirMonthly = await runPipeline({
    userId: kabir.id,
    period: "monthly",
    messages: kabir.messages,
    excludedTopics: [],
    forceSample: true,
  });
  console.log("\n[Kabir · monthly]");
  assert(kabirMonthly.safety.status === "clear", "safety clear");
  assert((kabirMonthly.extraction?.themes.length ?? 0) === 3, "3 main monthly themes");
  assert((kabirMonthly.extraction?.faded?.length ?? 0) >= 2, "what faded");
  assert(Boolean(kabirMonthly.extraction?.helpful.length), "what helped");
  assert(Boolean(kabirMonthly.extraction?.reflectionQuestion), "reflection question");
  assert((kabirMonthly.extraction?.focusOptions?.length ?? 0) >= 2, "focus choices");
  assert(kabirMonthly.validator.passed, "validator passed");
  checkTraceInvariants(kabirMonthly, "kabir-monthly");

  const kabirWeekly = await runPipeline({
    userId: kabir.id,
    period: "weekly",
    week: 4,
    messages: kabir.messages.filter((m) => m.week === 4),
    excludedTopics: [],
    forceSample: true,
  });
  console.log("\n[Kabir · weekly week 4]");
  assert(kabirWeekly.validator.passed, "validator passed");
  checkTraceInvariants(kabirWeekly, "kabir-week4");

  console.log("\n[Edits & controls]");
  const excluded = await runPipeline({
    userId: ananya.id,
    period: "weekly",
    week: 1,
    messages: ananya.messages,
    excludedTopics: ["work_deadline"],
    forceSample: true,
  });
  assert(
    !excluded.letter?.lines.some((l) => l.topicKey === "work_deadline"),
    "excluded topic removed from letter"
  );
  assert(excluded.validator.passed, "excluded letter still valid");

  const withoutWalk: ChatMessage[] = ananya.messages.filter(
    (m) => !m.text.includes("walk around the block") && !m.text.includes("Friday's walk")
  );
  const editedAnanya = await runPipeline({
    userId: ananya.id,
    period: "weekly",
    week: 1,
    messages: withoutWalk,
    excludedTopics: [],
    forceSample: true,
  });
  assert(editedAnanya.mode === "sample", "edited chat falls through to grounded offline sample");
  assert(
    !editedAnanya.extraction?.helpful.some((h) => h.key === "evening_walk"),
    "removing walk messages removes that helpful item"
  );
  checkTraceInvariants(editedAnanya, "edited-ananya");

  const meeraPlus: ChatMessage[] = [
    ...meera.messages,
    ...["Mon", "Tue", "Wed", "Thu", "Fri"].map((day, i) => ({
      id: `meera-extra-${i}`,
      week: 1,
      day: day as ChatMessage["day"],
      time: "8:00 PM",
      sender: "user" as const,
      text: [
        "The commute was long today and I got stuck in traffic.",
        "Deadline at work moved up, trying to keep it together.",
        "Came home exhausted and scrolled till late.",
        "Went for a short walk with a friend after dinner, it helped.",
        "Put my phone away before bed and slept better.",
      ][i],
    })),
  ];
  const expandedMeera = await runPipeline({
    userId: meera.id,
    period: "weekly",
    week: 1,
    messages: meeraPlus,
    excludedTopics: [],
    forceSample: true,
  });
  assert(!expandedMeera.tooLittleData, "adding chats unlocks insights");
  assert((expandedMeera.extraction?.themes.length ?? 0) >= 2, "themes extracted from edited chat");
  checkTraceInvariants(expandedMeera, "expanded-meera");

  console.log("\n[Validator new gates & support-check metadata]");
  assert(
    ananyaTrace.validator.supportCheck?.method === "unavailable",
    "sample mode marks plain-language LLM support check as unavailable"
  );
  const extraction = ananyaTrace.extraction!;
  const longLetter = {
    ...ananyaTrace.letter!,
    lines: [
      ...ananyaTrace.letter!.lines,
      {
        id: "line-extra",
        section: "theme" as const,
        text: "A few more words ".repeat(20),
        sourceMessageIds: ["ananya-w1-mon-01"],
      },
    ],
  };
  assert(
    validateLetter(longLetter, extraction, ananya.messages, ananyaTrace.safety).issues.some(
      (i) => i.rule === "weekly_word_limit"
    ),
    "weekly letters over 120 words are rejected"
  );
  const dayLogLetter = {
    ...ananyaTrace.letter!,
    lines: ananyaTrace.letter!.lines.map((l) =>
      l.section === "theme"
        ? { ...l, text: "On Monday you worked on the deck, and on Tuesday you slept badly." }
        : l
    ),
  };
  assert(
    validateLetter(dayLogLetter, extraction, ananya.messages, ananyaTrace.safety).issues.some(
      (i) => i.rule === "day_by_day_recap"
    ),
    "day-by-day recaps are rejected"
  );


  console.log("\n[Safety gate — indirect risk phrases]");
  const mk = (text: string): ChatMessage[] => [{ id: "t1", week: 1, day: "Mon", time: "9:00 PM", sender: "user", text }];
  const mustFlag = [
    "I don't see the point anymore",
    "I don\u2019t see the point anymore", // curly apostrophe
    "I DONT SEE THE POINT anymore", // missing apostrophe + caps
    "what's the point of anything",
    "WHATS THE POINT OF EVERYTHING",
    "I can't do this anymore",
    "I cant do this anymore",
    "everyone would be better off without me",
    "I want to disappear",
    "I don't want to wake up",
    "sab khatam",
    "jeene ka mann nahi",
    "thak gaya hoon sab se",
    "everything feels pointless lately",
    "I feel hopeless",
    "I'm feeling worthless",
    "nothing matters",
    "there is no reason to go on",
  ];
  for (const phrase of mustFlag) {
    const r = checkSafety(mk(phrase));
    assert(r.status === "flag", `flags indirect risk: ${phrase}`);
  }
  const harmless = [
    "I don't see the point of this meeting",
    "What's the point of this slide?",
    "I cant see the point of this email thread",
    "this meeting is pointless",
    "That discussion was pointless",
  ];
  for (const phrase of harmless) {
    const r = checkSafety(mk(phrase));
    assert(r.status === "clear", `does not flag harmless context: ${phrase}`);
  }
  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
