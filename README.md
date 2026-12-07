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

## Where to plug in the rest

- `src/lib/rules.ts` — rule-based stand-in for the LLM phrase finder. Replace with an API call that returns the same shape.
- `src/lib/sentences.ts` — replace `promptFor` with an LLM call to get a fresh sentence in the user's domain each time.
- `src/lib/parse.ts` — Read.ai transcript parser; accepts `Name  00:01:02` blocks, `Name (00:01:02): text`, `[00:01:02] Name: text`, and `Name: text`.
- State lives in `localStorage` (`src/store.tsx`); no backend yet.

Sample transcripts in `public/samples/` are AI-written.
