import { parseArgs } from 'node:util'
import { apiKey, createBot, getStatus, getBot, leave, downloadTranscript } from './baas.ts'
import { Transcript } from './transcript.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string', default: 'Epicenter Notetaker' },
    help: { type: 'boolean', short: 'h', default: false },
  },
})

const url = positionals[0]
const code = url?.match(/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i)?.[1]
if (values.help || !url || !code) {
  console.log(`Usage: npm start -- <https://meet.google.com/abc-defg-hij> [--name "Epicenter Notetaker"]`)
  process.exit(values.help ? 0 : 1)
}

try {
  apiKey()
} catch (err) {
  console.error((err as Error).message)
  process.exit(1)
}

const log = (msg: string) => console.log(`\x1b[36m[bot]\x1b[0m ${msg}`)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const say: Record<string, string> = {
  queued: 'queued, a bot is starting…',
  pickup_delayed: 'bot start delayed, still waiting…',
  joining_call: 'joining the call…',
  in_waiting_room: `in the waiting room: admit "${values.name}" in Meet`,
  in_call_not_recording: 'in the call',
  in_call_recording: 'in the call, recording (Ctrl+C to make it leave)',
  transcribing: 'call over, transcribing…',
  completed: 'done',
}

const id = await createBot(url, values.name!)
log(`bot ${id} sent to ${url}`)

let leaving = false
process.on('SIGINT', () => {
  if (leaving) process.exit(130)
  leaving = true
  log('asking the bot to leave… (Ctrl+C again to quit without the transcript)')
  leave(id).catch((err) => console.error(`[bot] leave failed: ${err.message}`))
})

// Meeting BaaS prefers webhooks; polling one bot every few seconds is fine for a demo
// and needs no public URL.
let last = ''
for (;;) {
  const s = await getStatus(id)
  if (s.status !== last) {
    last = s.status
    log(say[s.status] ?? s.status)
  }
  if (s.status === 'failed') {
    const d = await getBot(id).catch(() => null)
    console.error(`\x1b[31m[bot] the bot failed${d?.error_code ? `: ${d.error_code}` : ''}${d?.error_message ? ` ${d.error_message}` : ''}\x1b[0m`)
    process.exit(1)
  }
  if (s.status === 'completed') break
  await sleep(3000)
}

let link: string | null = null
for (let i = 0; !link && i < 60; i++) {
  link = (await getBot(id)).transcription
  if (!link) await sleep(5000)
}
if (!link) {
  console.error('\x1b[31m[bot] no transcript available (was anything said, and did the bot get in?)\x1b[0m')
  process.exit(1)
}

const utterances = await downloadTranscript(link)
const transcript = new Transcript(code)
for (const u of utterances) if (u.text.trim()) transcript.writeAt(u.speaker ?? 'Unknown', u.start, u.text.trim())
log(`transcript: ${transcript.path} (${transcript.count} lines)`)
