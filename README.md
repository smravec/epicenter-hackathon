# epicenter-hackathon — BetterSaid

A foreign-language tutor that finds better phrases in your real calls and drills them until you use them.

## Run it

```bash
npm install
npm run dev
```

Open the printed URL, go to **Calls** and load the three demo calls (or upload Read.ai `.txt` transcripts).
Demo flow: load Call 1 and 2 → the phrases found land on the **Study list** → run a session with **Start today's practice** on Home → load Call 3 → the phrases Anna used in that call jump to **Learnt**.

## Landing page

The main address (`#/`) opens a hero with no sidebar: the pitch and a **Try it** button on the left, which opens the questionnaire (see Onboarding) and then the dashboard at `#/home`, and a still picture on the right, with no animation (`public/hero-call.webp`). It shows a video call: the learner on camera, the others as letter avatars, and Memo the elephant listening. Her caption reads "I think we must **do a decision** about the provider this week" with the wrong part in red. Memo's speech bubble: "Better to say" with the corrected sentence, **make a decision** in green, and "Added to your study plan" below. The page background is the same pale lavender as the picture's edges, and the edges fade out, so the picture blends into the page. Below 1180 px the text sits above the picture. Code: `src/pages/Landing.tsx`, styles in `src/landing.css`.

## Onboarding

**Try it** opens a questionnaire at `#/start`: one question per screen, with Memo asking and a progress bar. Question 1 asks for the language to improve (English by default) and the mother tongue (Finnish by default), each a dropdown of 48 languages (`src/lib/languages.ts`). Question 2 asks where meetings come from: **Google Calendar** (default; Memo joins your Google Meet calls), or an AI note-taker you already use (**Read AI**, **Fireflies.ai**, **Granola**, **Otter.ai**); a line below says any other tool can be connected by API later in Settings. **Skip this step** goes on without connecting. Every connection is a demo for now: a BetterSaid-styled consent dialog lists the access and says nothing is shared, and no real sign-in happens (no imitation of other companies' login pages). The API option shows a demo endpoint and key. Settings shows the connection with Change and Disconnect, plus **Connect another tool by API**. Question 3 asks for your name as it shows in Google Meet (the speaker to track in transcripts; Skip leaves it empty, and Settings or each call can change it). Question 4 sets study days, the study schedule (from–to, pop-up every N minutes or hours) and phrases per repetition, the same fields as in Settings. Every onboarding screen and dialog fits the window without scrolling, down to a 375×667 phone. **Start learning** saves the answers and opens the dashboard; after that the page offers **Skip to dashboard**. Add questions in the `STEPS` list in `src/pages/Onboarding.tsx`.

The built-in practice sentences exist in Finnish and Russian. With any other mother tongue, practice shows the English sentence with the expression left out ("Fill the gap in English"). Phrase finding works in English only, so the questionnaire says so when another language to learn is picked.

## Dashboard pages

On **Vocabulary**, each expression shows its translation into your mother tongue right after it (`phraseInNative`: a hand-set translation, the AI's, or the built-in Finnish/Russian sentence bank; other mother tongues show none yet). A column shows how many times Memo noticed, across all uploaded calls, that you said the weaker wording where this expression would have fit ("8× might have been used"). Each expression also has a progress bar in its own column, lined up from row to row: how far it is toward learnt (the weakest word's memory half-life on a log scale, from a new phrase to the learnt threshold; `learnProgress` in `src/lib/model.ts`). New phrases show 0%, and a phrase still in study tops out at 99%. **Details** lists each time the weaker wording was said: a link to the call, its date and time in the call, "You said" and the BetterSaid version of the same sentence. The trash-bin **Remove from study plan** button asks for confirmation first; removed expressions can be restored from "Removed from study plan" at the bottom of the page.

A new dashboard fills itself with one sample meeting (`public/samples/call-1-weekly-sync.txt`) and nine expressions from it (`src/lib/samples.ts`, `src/lib/demo.ts`): *make a decision*, *explain to me*, *take so long to respond*, *get back to you*, *discuss something*, *by the end of the week*, *set up a meeting*, *a top priority* and *a blocker*. All nine are in active study with a short simulated history (nothing learnt, nothing in the backlog) and all are due, so the first session starts at once with as many as Settings allow and the next one takes the rest. Their practice sentences are written out for every mother tongue the questionnaire offers (`src/lib/demoVocabulary.ts`, `src/lib/demoVocabularyMore.ts`, `src/lib/demoVocabularyExtra.ts`), so the sample data needs no AI call, and the first practice session never waits for a sentence to be written. The sample call is marked `sample`: it is never sent to Claude for analysis and the rule-based finder skips it. If the name given in the questionnaire isn't a speaker in it, it tracks the demo's main speaker, Anna Petrova. **Reset demo data** starts again from fresh sample data. The top right card on Home is a meeting challenge carousel (arrows, dots, auto-advance every 7 s, paused on hover): each slide is a phrase to use in your next meetings with its own level, from 0 to 3 uses in real meetings (3 make it yours; sample levels are shown until uses are recorded). Originally it was a single meeting challenge: Memo picks a learnt phrase to use in your next meeting (+50 XP), shown big on a bright gradient; the sample data features “make a decision”, and shows it even before anything is learnt; on screens narrower than 1240px the card sits right under the hero (`CHALLENGE_PHRASE` in `src/lib/demo.ts`), with a level bar that fills as learnt phrases get used in real meetings (3 per level). Below it is a practice calendar for the last five weeks: each day's circle grows and brightens with the number of answers given that day, with today ringed and a streak badge (`src/lib/activity.ts`). Sample data adds a made-up history for past days (`demoActivity`; older dashboards get one on their next visit), since the simulated practice is compressed into minutes. The lower right card on Home suggests a learnt phrase to use in the next meeting (multi-word expressions not yet used in a meeting first), with **Another phrase** to cycle.

| Page | What it shows |
| --- | --- |
| Calls | Uploaded transcripts; click a row to read it with weak spots (orange) and newly used phrases (green) marked. The **Speakers** dropdown picks whose speech to analyze in each call: the speaker from Settings by default, or anyone else in that call. Only that person's turns feed the study list. Opening a call shows **Improvements**: each sentence worth improving once (as said, with every fix applied, and in the mother tongue), and the phrases to learn from that call in English and the mother tongue with their study status; **Edit** changes a phrase's English wording and its mother-tongue form, **Remove** takes it out of study. **Transcript** shows the whole call |
| Study list | Every phrase found in your calls or added by hand, in one list: the next session (due phrases, then up to 2 new ones), due after this session, coming up, and new phrases waiting their turn by priority (top 5, then "show all"). **Details** shows the evidence and scores; **Remove** takes a phrase out (restorable) |
| Learnt | Active vocabulary: finished drills, or used in a new call |
| Integrations | Google Calendar and the AI note-takers (Read AI, Fireflies.ai, Granola, Otter.ai), each with Connect/Disconnect, and an API section: endpoint, Bearer key (create, copy, regenerate, revoke), JSON fields, example body and cURL. All connections are demos (`src/pages/Integrations.tsx`) |
| Settings | Default speaker to track (typed name; the speakers found in your calls are listed under it, and each call can override it on Calls), Active/Paused, language to learn and mother tongue, Meetings (what's connected, with a link to Integrations), study days, study schedule (from–to hours and how often the pop-up comes back), phrases per session |

## Practice pop-up

Opens on its own on study days within the study schedule (default 09:00–18:00), every set interval (default 30 minutes, counted from when it was last closed), whenever there is something to practise (not while Paused), or by hand from **Start session** in the top bar of every page (next to the avatar, with the number due) or **Start today's practice** on Home. A session follows `learning-model/lesson.ts`: phrases that are due, most overdue first, then up to 2 new phrases from the top of the list, capped by phrases per session (`src/lib/session.ts`). Answering a new phrase starts it in spaced repetition; there is no separate accept or start step. Each card shows a sentence in your mother tongue with the studied phrase underlined; you say it in English (Web Speech API, Chrome/Safari; typing works everywhere). The answer counts as correct when it contains the phrase; the correct version is shown either way. Can't recall it? **Show the correct answer** reveals the English sentence; the card then counts as missed and comes back at the end of the session. Each card can also **Remove from study** or **Mark as learnt**.

Sentences come from a Finnish/Russian/English bank in `src/lib/sentences.ts` (3 per phrase), a stand-in for generating a new sentence with an LLM each time. Hand-added phrases get an "use it in your own sentence" prompt.

The memory model's time scale (one model "day") and the answers needed to learn a phrase are fixed defaults (1 minute and 5, in `DEFAULT_SETTINGS`); they are no longer shown in Settings. When a phrase comes back is decided by the half-life model in `learning-model/`. Due dates that land on a day off move to the next study day at the schedule's start time (`src/lib/schedule.ts`).

## AI transcript analysis

Study lists come from Claude reading your calls, following the team's prompt (`server/prompt.ts`, copied verbatim from *Transcript analysis prompt — Speak It, Keep It*).

1. **Input:** only calls marked as consented (Consent column on **Calls**, or the checkbox before uploading) with a speaker to analyze (the call's own pick from the Speakers column, otherwise the speaker from Settings); that person is the meeting's `selected_speaker_id`. Turns get positional IDs (`t1`, `t2`, …), and phrases you have practised, removed, learnt or added by hand are sent as `excluded_phrases`.
2. **Model call:** `POST /api/analyze` (`server/analyze.ts`) calls `claude-opus-5-5` with structured output matching `shared/analysis-contract.ts`, high effort, a cached system prompt, and server-side refusal fallbacks. The key never reaches the browser.
3. **Validation:** the browser checks every suggestion again: score bounds, evidence turns that exist and belong to the learner, exact quotes, timestamps, `observed_opportunities` = distinct cited turns, W ≤ 2 dropped, excluded phrase/sense dropped. Failed suggestions are hidden and listed under "why?" on **Calls**.
4. **Ranking:** priority = 4D + 3.5F + 2.5W, sorted by priority, then W, D and phrase ID. New phrases join sessions in that order, and the **Study list** shows the top 5 waiting by default.
5. **Merging:** results go straight onto the Study list. A phrase/sense you have practised or removed keeps its status and learning history; new phrases the run no longer returns disappear.

The analysis re-runs on its own when calls, consent, learner or languages change. Without a key the app falls back to the rule-based finder (`src/lib/rules.ts`).

To turn it on locally, put the key in `.env.local` (gitignored) and restart `npm run dev`:

```bash
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env.local
```

Sentence translations for the Calls page come from `POST /api/translate` (`server/translate.ts`, contract in `shared/translate-contract.ts`). They need the same key, are requested once per sentence and mother tongue, and are saved in the browser. Phrases show their mother-tongue form without a key (the AI's meaning, or the sentence bank).

On Vercel, set `ANTHROPIC_API_KEY` in the project's environment variables; `api/analyze.ts` serves the endpoint. `npm run check:analysis` runs the validation against the review cases from the prompt draft.

Not decided yet (from the draft): the handoff's display thresholds (only the top-5 default is applied), and whether the improvement types, English explanations and input envelope are final contracts.

## Where to plug in the rest

- `src/lib/rules.ts` — rule-based fallback when no API key is configured.
- `src/lib/sentences.ts` — replace `promptFor` with an LLM call to get a fresh sentence in the user's domain each time.
- `src/lib/parse.ts` — Read.ai transcript parser; accepts `Name  00:01:02` blocks, `Name (00:01:02): text`, `[00:01:02] Name: text`, and `Name: text`.
- State lives in `localStorage` (`src/store.tsx`); no backend yet.

Sample transcripts in `public/samples/` are AI-written.

### Progress page

Charts of your progress over a week, month (the default), quarter or year, each compared with the period before: expressions learnt (in practice vs. used in a meeting), active vocabulary over time, practice answers, share of answers right, weak spots per meeting, the journey from noticed to used, kinds of improvement and answers per weekday. The history is sample data (`src/lib/progressData.ts`, deterministic per day); its last five weeks of answers match the Home calendar. The chart kit is plain HTML/SVG with hover tooltips (`src/charts.tsx`).

### Meetings page

The page opens with a dashed **Add a meeting transcript manually** bar (click it for the upload, paste, consent and demo-meeting dialog, or drop .txt files on it) above the list of meetings. Each row has a chevron that opens its details, the speaker to track, your turns, weak spots, the study phrases you used in it, and Remove with a trash icon. Each meeting has three tabs: **Improvements** (what you said and the better version), **Added to study plan** (the call's expressions in the same four tabs and rows as the Vocabulary page: In active study, New discoveries, Backlog, Learnt) and **Transcript**. The Meet bot panel sits below the list.

(Earlier versions also added 15 extra sample expressions and 11 more sample meetings; they were removed to keep the demo small.)

### Adding an expression by hand

On the Vocabulary page, type an expression and press **Look up**: a card shows its mother-tongue translation, a one-line meaning and three examples from work meetings with their translations. **Add to study plan** adds it with all of that (the examples also appear under Details). Common meeting expressions come from a built-in dictionary with Finnish and Russian (`src/lib/lookup.ts`); anything else is looked up by Claude through `/api/lookup` (`server/lookup.ts`, contract in `shared/lookup-contract.ts`), which needs `ANTHROPIC_API_KEY`. Without it, the card offers to add the expression anyway. There is no note field any more.

Each Vocabulary row shows two counts: how many times the expression **might have been used** in your meetings, and how many times you **used it in your meetings** (green once it is above zero). The due-time pills are gone. Sample expressions start with no recorded uses.

## Practice sentences in your own voice

Practice shows a sentence **only in your mother tongue**, with the expression underlined in that language, and you say it in English. The sentences are written by Claude from your own turns in your meetings (topics, names and the words you already use), so they sound like something you would say: for *bandwidth* in Finnish, "Minulla ei ole juuri nyt {kapasiteettia} käsitellä sitä" → "I don't have bandwidth to process it right now." `src/practiceSentences.tsx` asks `/api/practice` (`server/practice.ts`, contract in `shared/practice-contract.ts`) in batches of 8 for every expression without sentences yet, and stores 3 per mother tongue on the phrase. Without an API key, the 15 extra sample phrases have a hand-written sentence each, other phrases use the sentence bank, and the fallback prompt names the expression in the mother tongue, never in English.

In a session the hint is hidden until you press **Show the hint** (first part of the phrase, then **show all**), separately for each sentence; it appears in place of the button, so the card does not move. The card footer has **Remove from study plan** (trash icon) and **Mark as learnt**; a sentence answered without a hint counts as full recall. **Next** skips a sentence without counting it. The practice card is sized to fit the screen without scrolling.

**Load demo data / Reset demo data** loads the built-in sample (see above) whether or not there is an Anthropic key; Claude analyses only meetings you add yourself. Practice sentences for your own expressions are written in the background, retried if a request fails, and a practice card whose phrase has none yet waits for Claude to write one ("Writing a sentence from your meetings…"), so the generic "say your own sentence" prompt only appears when there is no API key.

### How a practice card goes

Each expression gets up to three attempts:

1. Say the sentence in English. Right: five stars, the English sentence with the expression highlighted, and the session moves on by itself after 6 seconds; **Next** (it fills up while you wait) moves on straight away.
2. Wrong: the card shows the expression and "Try again using" it.
3. Wrong again: Memo says "Listen to me", reads the English sentence aloud (browser speech synthesis) and asks you to repeat it.

A right answer at any attempt gets five stars and moves on. After the third miss Memo reads the sentence once more and the session moves on anyway. The memory model only counts the first answer, so an expression you needed help with comes back sooner; the summary shows it as "with help". Missed expressions no longer return at the end of the same session. **I said it right** covers speech recognition mishearing you.

At the end of a session the summary shows the results of that session: how many expressions you said right on the first try, right with a hint (the expression shown, or after listening), and missed, each with the expressions listed, plus an encouraging line that depends on your first-try share. Skipped, removed and marked-as-learnt ones are listed in one line below.

A meeting's **Improvements** tab lists each of your sentences once, with every correction that applies to it. Sentences without a clean correction are left out, and the same sentence caught twice (once with the words before it) shows once. Corrections reuse the exact wording change from Claude's own rewrite (`aiSwap` in `src/lib/improvements.ts`), so a pattern like "discuss (something)" is never pasted in literally: "discuss about it" becomes "discuss it". On the Vocabulary page the unfold icon to the left of each expression opens its details (where it was heard, examples, practice history); the Details link is gone.

Vocabulary rows no longer show practice statistics (correct count, weakest word, recall, half-life): under each expression is what it means, its mother-tongue meaning and the wording it replaces.

In each improvement the wording you used is struck out and the correct expression in the better sentence is highlighted green. The marks come from a word-by-word comparison of the two sentences (`diffMarks` in `src/pages/Calls.tsx`), widened to the whole expression.

## Deploying to a server

`server/prod.ts` is the production server: it serves the built app from `dist/` and the same API as the dev server (`/api/analyze`, `/api/translate`, `/api/lookup`, `/api/practice`, `/api/judge`, `/api/meet-bot`). The `Dockerfile` builds the app and runs it on port 3000:

```bash
docker build -t bettersaid .
docker run -d --name bettersaid --env-file .env -p 3000:3000 bettersaid
```

`.env` holds `ANTHROPIC_API_KEY` (and `MEETINGBAAS_API_KEY` for the meeting bot). It runs at **https://bettersaid.app** (also https://bettersaid.nomika.digital; www.bettersaid.app redirects to bettersaid.app) on the team's Hetzner server, behind the Caddy that already serves wiki.nomika.digital: the container joins Caddy's `outline_web` network and Caddy proxies both domains to `bettersaid:3000` with automatic certificates. To update it: `git pull` in `/root/bettersaid/app`, rebuild the image and recreate the `bettersaid` container with `--env-file /root/bettersaid/.env --network outline_web`.

A spoken answer counts as correct when it contains the expression either as stored or as it stands in the practice sentence ("takes so long to respond" for "take so long to respond"), with word endings ignored ("takes", "responded") and placeholder words left out ("discuss something" passes for "discuss the retries"). See `gradeAnswer` in `src/lib/model.ts`. Only answers that fail this go to Claude for a second opinion.

Speech recognition listens continuously and stops after 1.5 seconds of silence (8 seconds if nothing is said at all), so a short pause mid-sentence doesn't end the answer. Tapping the mic stops it at once. `SILENCE_MS` and `NO_SPEECH_MS` in `src/practice.tsx`.

## Phones

Below 820 px wide the sidebar becomes a tab bar at the bottom (Integrations is labelled "Apps" there), Start session becomes "Practise", meetings show as cards, vocabulary rows stack the numbers under the expression, and practice fills the whole screen. The rules are the "Phones and narrow tablets" blocks at the end of `src/index.css`.



## Keeping the AI budget safe at a demo

When many people open the app at once, only their own actions reach Claude:

- The sample meeting, its nine expressions and their practice sentences are built in, so a new visitor costs nothing.
- Should a sample sentence ever be missing, the app asks for it with the sample call's lines only, so every visitor with that language sends the same request. `server/prod.ts` keeps answers to practice, translate and lookup requests (up to 2000) and shares an answer already on its way, so Claude is asked once per language.
- A practice card waits at most 6 seconds for a sentence to be written (`WRITING_MAX_MS` in `src/practice.tsx`); after that it shows without one, and a sentence that arrives later is kept for next time.
- Each visitor (by IP address, from Caddy's `X-Forwarded-For`) may make at most 60 Claude requests a minute, and the server runs at most 8 at a time. Past that the API answers 429 and the app falls back as it does without a key.
