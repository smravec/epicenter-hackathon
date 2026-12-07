# google-meets-bot

A terminal bot that joins a Google Meet call as its own participant ("Epicenter Notetaker"), listens, and writes a live English transcript.

It runs its own headless Chrome in the background (a separate throwaway profile, not your browser or Google login). It turns on Meet's live captions and reads them from the page, so there is no audio capture, no speech-to-text API and no keys.

## Run it

Needs Node 22+ and Google Chrome installed.

```bash
cd google-meets-bot
npm install
npm start -- https://meet.google.com/abc-defg-hij
```

The bot asks to join, and someone in the call clicks **Admit**. Then it turns captions on and prints each line as it's said. A grey line shows what's being said right now. Stop it with Ctrl+C, or end the call or remove the bot.

| Option | |
| --- | --- |
| `--name "My Bot"` | name shown in the call |
| `--headed` | show the bot's browser window (debugging) |
| `--debug` | save a screenshot of each step to `debug/` |

## Output

`transcripts/YYYY-MM-DD_HH-MM_<meet-code>.txt`, written live (`tail -f` it):

```
Google Meet abc-defg-hij
2026-12-07T18:30:00.000Z

[00:00:04] Anna Petrova: Hi, can everyone hear me?
[00:00:09] Simon Mravec: Yes, loud and clear.
```

This is one of the formats the Callback dashboard's upload accepts.

## Limits

- The bot joins as a guest. The host has to admit it, and meetings that don't allow guests (some Workspace orgs) won't let it in.
- Speaker names and text come from Meet's captions (English). If Meet changes its page, fix the labels in `src/selectors.ts`.

## Files

- `src/index.ts`: command line, start and stop
- `src/meet.ts`: launch Chrome, join, wait to be admitted, turn on captions, notice when the call ends
- `src/captions.ts`: reads caption blocks in the page and turns them into final lines without duplicates
- `src/transcript.ts`: transcript file and terminal output
- `src/selectors.ts`: every Meet label the bot depends on
