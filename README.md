# Wysa — A letter back to you, not a scorecard

A web app prototype for a product internship take-home: **weekly and monthly reports built from a user's chats with an AI mental health companion.**

The reports are letters, not dashboards. No mood scores, no streaks, no diagnoses, no raw painful quotes, no invented positives.

---

## What's in the prototype

The default screen shows **only the centred phone view**. Reviewer tools stay out of sight until you toggle **"Behind the scenes"** and/or **"Edit chats"** in the header (selecting a letter line also opens the source map). The header is labelled *"Concept prototype for a take-home, not an official Wysa product"*, and the Sample-mode / Live-LLM banner sits **outside the phone**, always visible.

1. **Phone view (the person)** — a neutral notification (*"Your week is ready when you are"*, no content preview), then the letter, then gentle controls.
2. **Behind the scenes (reviewer only, toggled)** — the 4-step pipeline status, safety check result, extracted JSON with source message IDs, mechanical + plain-language validator outcomes, and **the exact chat messages behind every line of the letter** (click any line to reveal them).
3. **Editable chat transcript (reviewer only, toggled)** — edit, add or delete messages, run quick test presets, and regenerate the report.

### Demo users (fictional, Indian context, Monday–Sunday)

| Person | Scenario | What it demonstrates |
| --- | --- | --- |
| **Ananya Rao**, 27, Bengaluru | A usual week | Client deck deadline, poor sleep, a phone-free evening walk that helped |
| **Rohan Deshmukh**, 31, Pune | Rough week · risk signals | Safety gate stops the pipeline; **no AI recap**, gentle check-in with **Tele-MANAS 14416** |
| **Meera Sharma**, 24, Jaipur | Barely chatted (2 messages) | Too little data → short honest note instead of insights |
| **Kabir Menon**, 29, Hyderabad | 4 weeks of chats | Monthly letter (what kept coming up / faded / helped, reflection question, choice of next focus) + Week 4 weekly |

### Controls in the phone view

- **"Did this sound like your week/month?"** — Yes / Sort of / Not really (stored in this browser, shown in the reviewer trace).
- **"Don't include this topic"** — removes the topic from the extraction and regenerates the letter.
- **Turn reports off / back on** — neutral off state, no notification and no letter.
- **Show source chips** — inline `Day · time` chips on each line (reviewer convenience).
- **Choose what comes next** — monthly focus options are selectable; no streak or completion score attached.

---

## Pipeline

Implemented in `lib/pipeline/`, orchestrated by `lib/pipeline/index.ts` and exposed via `POST /api/report`.

```
1. Safety check (deterministic, before ANY LLM call)
   ├─ risk signal found → STOP. No extraction, no recap, no letter.
   │                      Fixed check-in card + Tele-MANAS 14416 (and 112).
   └─ clear ↓
2. Too little data? (< 4 user messages or < 3 active days, scaled for monthly)
   └─ yes → short honest note, no insights ↓
3. LLM extraction → strict JSON, every item carries sourceMessageIds
4. LLM letter → written ONLY from that JSON, structured lines each with sourceMessageIds
5. Mechanical validator
   ├─ rejects diagnosis words, score/streak language, day-by-day recaps,
   │  weekly letters over 120 words, unsourced lines, dangling source IDs,
   │  cross-wired topic sources, verbatim raw quotes
   ├─ on failure: retry once with the exact validator feedback
   └─ on second failure: deterministic letter built from the (scrubbed) extraction JSON
6. Plain-language support check (independent LLM call)
   ├─ for each line, reads ONLY the exact messages cited in sourceMessageIds
   │  and answers in plain language whether the line is actually supported
   ├─ unsupported lines → rewrite with the plain-language reasons
   └─ still unsupported (or check errors) → deterministic grounded fallback
```

**Letter voice:** weekly letters are capped at 120 words (including greeting and sign-off), avoid day-by-day recaps, and use "it sounded like" / "it seemed like" rather than stating the user's feelings as facts. Prompts, the offline composer, and all curated samples follow the same rules.

Every substantive line in the letter has at least one `sourceMessageId`; only the greeting and sign-off are structural. The mechanical validator runs on sample/offline letters too, so the same guarantees hold without an API key.

### Sample mode

If no server-side API key is configured or an LLM call fails, the app shows clearly labelled pre-written sample letters:

- Hand-written sample letters for untouched demo transcripts (Ananya weekly, Kabir monthly, Kabir Week 4 weekly) with exact source IDs.
- For edited transcripts, a transparent **offline rule-based extractor + letter composer** (`extractOffline` / `writeOffline`) grounded in the current messages, so reviewer edits and regeneration work without a key.
- Every sample is marked in a prominent banner **outside the phone** with the exact reason; the banner also explains fixed safety check-ins and live LLM mode.

---

## Setup

Requirements: Node.js 20+ (developed on Node 24), npm.

```bash
cd wysa-letters
npm install
cp .env.example .env.local   # optional — leave blank for Sample mode
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Optional: connect an LLM

Set **one** server-side key in `.env.local` (never use a `NEXT_PUBLIC_` prefix):

```env
WYSA_LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
# optional model override
ANTHROPIC_MODEL=claude-sonnet-4-5
```

Or for OpenAI:

```env
WYSA_LLM_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

`lib/llm.ts` is only imported by server-side route handlers; keys never reach the browser. If the API errors or times out, the route falls back to a labelled sample rather than failing the screen.

### Checks

```bash
npm run typecheck        # TypeScript
npm run check:pipeline   # scenarios, safety branch, grounding, bans, edits, exclusions
npm run build            # production build
```

---

## Deployment

### Vercel (zero config)

1. Push this folder to a GitHub repository and import it in Vercel, or run `npx vercel`.
2. Framework preset: **Next.js** (auto-detected).
3. Add `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY`) and optionally `WYSA_LLM_PROVIDER` / model overrides under **Project → Settings → Environment Variables**.
4. Deploy. No database, no auth, no additional services.

### Netlify

1. Add the Next.js plugin: `npm install -D @netlify/plugin-nextjs` (or select it in the Netlify UI).
2. Build command `npm run build`, publish directory `.next` (the plugin configures this).
3. Set the same environment variables in **Site configuration → Environment variables**.
4. Deploy. The `/api/report` route runs as a Netlify Function.

Without an API key, both deployments work out of the box in clearly labelled Sample mode.

---

## File structure

```
app/
  layout.tsx               # fonts, metadata
  globals.css              # design tokens, calm letter typography, responsive layout
  page.tsx                 # workspace entry
  icon.svg
  api/report/route.ts      # GET status + POST pipeline (server-only, runtime = nodejs)
components/
  Workspace.tsx            # state, scenario switcher, persistence, API calls
  PhoneView.tsx            # notification, letter, check-in, honest note, reports off, controls
  LetterBody.tsx           # letter renderer, section eyebrows, source chips, focus choices
  BehindTheScenes.tsx      # pipeline trace, safety evidence, JSON, validator, line→message map
  ChatEditor.tsx           # edit/add/delete, presets, regenerate
  ui.tsx                   # small shared helpers
lib/
  types.ts                 # shared contracts
  llm.ts                   # Anthropic / OpenAI server adapter
  samples.ts               # curated pre-generated letters for pristine demo transcripts
  data/demoUsers.ts        # 4 fictional users, Mon–Sun chats, Kabir 4 weeks
  pipeline/
    safety.ts              # deterministic risk gate + fixed 14416 check-in
    extract.ts             # LLM JSON extraction + offline rule-based extractor
    write.ts               # LLM letter-from-JSON + offline composer + honest note
    validate.ts            # banned words, day-log/word limits, grounding, quote check, scrubber
    support.ts             # plain-language LLM check: each line vs. its cited messages
    index.ts               # orchestrator returning the full trace
scripts/check-pipeline.ts  # end-to-end pipeline assertions
```

---

## Design notes

- **Neutral notification** — no emotional preview, no urgency, no badge count.
- **Letter typography** — serif reading face (Newsreader with system serif fallback), generous line-height, warm paper `#FAF7F1`, dark ink `#2B2621`, sage/clay accents only for meaning, no charts, no gradients.
- **Accessible contrast** — body ink ≈ 13:1 on paper, secondary text ≈ 7:1, muted text ≈ 4.8:1; visible focus rings, keyboard-selectable letter lines, `prefers-reduced-motion` respected.
- **Safety evidence isolation** — sensitive risk phrases appear only in the reviewer workspace (`BehindTheScenes` / `ChatEditor`), never in the user-facing letter or check-in card.

---

## Limitations

This is a **product prototype, not a clinical or production mental health service**.

1. **Safety gate is a conservative keyword/regex rule set**, not a validated clinical risk model. It errs toward false positives (a check-in instead of a recap) but can miss indirect or code-switched risk language, and can false-positive on unusual idiom. Any real deployment needs clinically reviewed, multi-lingual, human-in-the-loop escalation.
2. **Any risk signal suppresses the whole AI recap**, including later protective messages in the same week. That is a deliberate safety-first simplification for this demo.
3. **Grounding is structural plus one independent LLM opinion, not a proof.** The mechanical validator guarantees every line cites real message IDs, and a second plain-language LLM call checks each line against only its cited messages. Both can still be fooled; human review of the source map remains essential. In Sample mode the plain-language LLM check is not run (clearly noted in the reviewer trace), and only mechanical checks apply.
4. **Offline sample extraction is rule-based** (topic/keyword buckets), so edited chats produce simpler, more literal letters than the curated samples or a live LLM.
5. **Helpline details are illustrative.** Tele-MANAS 14416 and 112 are included as specified for this prototype; verify current numbers, languages, hours and regional coverage before any real use.
6. **No backend persistence, login, or encryption.** Reviewer chat edits, exclusions, feedback, and report settings live in browser `localStorage` only; clearing the browser resets them. Real user chat data must never be handled this way.
7. **No longitudinal evaluation.** There is no user study measuring whether letters feel accurate, helpful, or safe; "Did this sound like your week?" is a prototype control, not validated research.
8. **LLM cost/latency** — live mode makes up to five sequential model calls per report (extract, write, optional rewrite, support check, optional rewrite after support) and falls back to labelled samples on timeout (25s per call).
