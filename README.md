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
| Studying | Phrases in spaced repetition: 1 → 3 → 8 → 20 min, 5 correct in a row = learnt |
| Learnt | Active vocabulary: finished drills, or used in a new call |

## Where to plug in the rest

- `src/lib/rules.ts` — rule-based stand-in for the LLM phrase finder. Replace with an API call that returns the same shape.
- `src/pages/Studying.tsx` — "Said it right / Missed" buttons stand in for the spoken drill (sentence in native language → speech-to-text → correction). Dispatch `{ type: 'review', id, correct }` from the drill.
- `src/lib/parse.ts` — Read.ai transcript parser; accepts `Name  00:01:02` blocks, `Name (00:01:02): text`, `[00:01:02] Name: text`, and `Name: text`.
- State lives in `localStorage` (`src/store.tsx`); no backend yet.

Sample transcripts in `public/samples/` are AI-written.
