# epicenter-hackathon — Callback

A foreign-language tutor that finds better phrases in your real calls and drills them until you use them.

## Run it

```bash
npm install
npm run dev
```

Open the printed URL, go to **Calls** and load the three demo calls (or upload Read.ai `.txt` transcripts).
Demo flow: load Call 1 and 2 → accept suggestions in **To review** → start some in **Backlog** → load Call 3 → the phrases Anna used in that call jump to **Learnt**.

## Dashboard pages

| Page | What it shows |
| --- | --- |
| Calls | Uploaded transcripts; click a row to read it with weak spots (orange) and newly used phrases (green) marked |
| To review | Suggested phrases ranked by priority (domain fit 40%, frequency 30%, weakness 30%); accept or reject |
| Backlog | Accepted phrases and phrases added by hand |
| Studying | Phrases in spaced repetition, split into this session (up to the per-session limit), waiting, and coming up |
| Learnt | Active vocabulary: finished drills, or used in a new call |
| Settings | Active/Paused, language to learn and mother tongue, study days, session time, repetition interval (minutes or hours + value), answers to learn, phrases per session |

## Practice pop-up

Opens on its own during a study day after session time whenever phrases are due (not while Paused), or by hand from **Practice now** in the sidebar or **Start session** on Studying. Each card shows a sentence in your mother tongue with the studied phrase underlined; you say it in English (Web Speech API, Chrome/Safari; typing works everywhere). The answer counts as correct when it contains the phrase; the correct version is shown either way. Each card can also **Remove from study** or **Mark as learnt**.

Sentences come from a Finnish/Russian/English bank in `src/lib/sentences.ts` (3 per phrase), a stand-in for generating a new sentence with an LLM each time. Hand-added phrases get an "use it in your own sentence" prompt.

The repetition interval is a number plus a unit, minutes or hours. It defaults to 1 minute, growing ×2.5 after each correct answer (1 → 2.5 → 6.3 → 15.6 min, 5 correct = learnt) so the demo fits the evening. Due dates that land on a day off move to the next study day at session time (`src/lib/schedule.ts`).

## AI transcript analysis

Study lists come from Claude reading your calls, following the team's prompt (`server/prompt.ts`, copied verbatim from *Transcript analysis prompt — Speak It, Keep It*).

1. **Input:** only calls marked as consented (Consent column on **Calls**, or the checkbox before uploading) in which the selected learner speaks. Turns get positional IDs (`t1`, `t2`, …), and phrases you already accepted, rejected or learnt are sent as `excluded_phrases`.
2. **Model call:** `POST /api/analyze` (`server/analyze.ts`) calls `claude-opus-5-5` with structured output matching `shared/analysis-contract.ts`, high effort, a cached system prompt, and server-side refusal fallbacks. The key never reaches the browser.
3. **Validation:** the browser checks every suggestion again: score bounds, evidence turns that exist and belong to the learner, exact quotes, timestamps, `observed_opportunities` = distinct cited turns, W ≤ 2 dropped, excluded phrase/sense dropped. Failed suggestions are hidden and listed under "why?" on **Calls**.
4. **Ranking:** priority = 4D + 3.5F + 2.5W, sorted by priority, then W, D and phrase ID. **To review** shows the top 5 by default.
5. **Merging:** a phrase/sense you already decided on keeps its status and learning history; pending suggestions the new run no longer returns disappear.

The analysis re-runs on its own when calls, consent, learner or languages change. Without a key the app falls back to the rule-based finder (`src/lib/rules.ts`).

To turn it on locally, put the key in `.env.local` (gitignored) and restart `npm run dev`:

```bash
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env.local
```

On Vercel, set `ANTHROPIC_API_KEY` in the project's environment variables; `api/analyze.ts` serves the endpoint. `npm run check:analysis` runs the validation against the review cases from the prompt draft.

Not decided yet (from the draft): the handoff's display thresholds (only the top-5 default is applied), and whether the improvement types, English explanations and input envelope are final contracts.

## Where to plug in the rest

- `src/lib/rules.ts` — rule-based fallback when no API key is configured.
- `src/lib/sentences.ts` — replace `promptFor` with an LLM call to get a fresh sentence in the user's domain each time.
- `src/lib/parse.ts` — Read.ai transcript parser; accepts `Name  00:01:02` blocks, `Name (00:01:02): text`, `[00:01:02] Name: text`, and `Name: text`.
- State lives in `localStorage` (`src/store.tsx`); no backend yet.

Sample transcripts in `public/samples/` are AI-written.
