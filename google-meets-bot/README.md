# google-meets-bot

Paste a Google Meet link and a bot ("Epicenter Notetaker") joins the call, records it, and saves an English transcript when the call ends.

The bot is run by [Meeting BaaS](https://meetingbaas.com), a hosted meeting-bot API, so it joins like a normal participant. This script sends the bot, shows its status, and downloads the transcript.

## Setup (once)

1. Sign up at https://dashboard.meetingbaas.com (Google or GitHub login works).
2. Copy your API key from the dashboard.
3. Create `google-meets-bot/.env`:
   ```
   MEETINGBAAS_API_KEY=your-key
   ```
4. `npm install`

## Run

```bash
npm start -- https://meet.google.com/abc-defg-hij
```

The bot knocks; click **Admit** in Meet. The terminal shows its status. When the call ends (or you press Ctrl+C to make the bot leave), it waits for the transcript and writes:

`transcripts/YYYY-MM-DD_HH-MM_<meet-code>.txt`

```
Google Meet abc-defg-hij
2026-12-07T18:30:00.000Z

[00:00:04] Anna Petrova: Hi, can everyone hear me?
[00:00:09] Simon Mravec: Yes, loud and clear.
```

This is one of the formats the Callback dashboard's upload accepts.

`--name "My Bot"` changes the bot's name in the call.

## Files

- `src/index.ts`: command line: send the bot, follow its status, save the transcript
- `src/baas.ts`: Meeting BaaS v2 API client
- `src/transcript.ts`: transcript file format
