import { parseArgs } from 'node:util'
import type { Browser, Page } from 'playwright'
import { launch, join, waitAdmitted, enableCaptions, waitForEnd, leave, log, type Options } from './meet.ts'
import { startCaptions } from './captions.ts'
import { Transcript } from './transcript.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string', default: 'Epicenter Notetaker' },
    headed: { type: 'boolean', default: false },
    debug: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
})

const url = positionals[0]
const code = url?.match(/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i)?.[1]
if (values.help || !url || !code) {
  console.log(`Usage: npm start -- <https://meet.google.com/abc-defg-hij> [--name "Epicenter Notetaker"] [--headed] [--debug]

  --name    name the bot shows in the call
  --headed  show the bot's browser window (for debugging)
  --debug   save screenshots of each step to debug/`)
  process.exit(values.help ? 0 : 1)
}

const opts: Options = { headed: values.headed!, debug: values.debug! }
let browser: Browser | undefined
let page: Page | undefined
let stopCaptions: (() => void) | undefined
let transcript: Transcript | undefined
let shuttingDown = false

async function shutdown(reason: string, code = 0): Promise<never> {
  if (shuttingDown) process.exit(code)
  shuttingDown = true
  stopCaptions?.()
  log(`stopping: ${reason}`)
  if (page) await leave(page)
  await browser?.close().catch(() => {})
  if (transcript) log(`transcript: ${transcript.path} (${transcript.count} lines)`)
  process.exit(code)
}

process.on('SIGINT', () => void shutdown('Ctrl+C'))
process.on('SIGTERM', () => void shutdown('terminated'))

try {
  ;({ browser, page } = await launch(opts))
  await join(page, url, values.name!, opts)
  await waitAdmitted(page, opts)
  transcript = new Transcript(code)
  log(`writing transcript to ${transcript.path}`)
  stopCaptions = await startCaptions(page, transcript)
  await enableCaptions(page, opts)
  const reason = await waitForEnd(page)
  await shutdown(reason)
} catch (err) {
  console.error(`\x1b[31m[bot] ${err instanceof Error ? err.message : String(err)}\x1b[0m`)
  await shutdown('error', 1)
}
