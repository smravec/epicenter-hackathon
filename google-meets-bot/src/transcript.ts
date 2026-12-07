import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Plain-text transcript, one line per finished utterance:
//   [00:01:02] Speaker Name: text
// This is one of the formats the Callback dashboard's parser accepts
// (src/lib/parse.ts), so the file can be uploaded there as-is.

const pad = (n: number) => String(n).padStart(2, '0')

function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

export class Transcript {
  readonly path: string
  private readonly start = Date.now()
  private lines = 0

  constructor(meetCode: string, dir = 'transcripts') {
    mkdirSync(dir, { recursive: true })
    const d = new Date(this.start)
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`
    this.path = join(dir, `${stamp}_${meetCode}.txt`)
    writeFileSync(this.path, `Google Meet ${meetCode}\n${d.toISOString()}\n\n`)
  }

  write(speaker: string, text: string, at = Date.now()): void {
    const line = `[${elapsed(at - this.start)}] ${speaker}: ${text}`
    appendFileSync(this.path, line + '\n')
    this.lines++
    clearPending()
    console.log(line)
  }

  get count(): number {
    return this.lines
  }
}

// One grey "live" line at the bottom of the terminal, rewritten as captions update.
let pendingShown = false
export function showPending(speaker: string, text: string): void {
  if (!process.stdout.isTTY) return
  const cols = process.stdout.columns || 100
  let s = `… ${speaker}: ${text}`
  if (s.length > cols - 1) s = '… ' + s.slice(s.length - (cols - 3))
  process.stdout.write(`\x1b[2K\r\x1b[2m${s}\x1b[0m`)
  pendingShown = true
}

export function clearPending(): void {
  if (pendingShown && process.stdout.isTTY) process.stdout.write('\x1b[2K\r')
  pendingShown = false
}
