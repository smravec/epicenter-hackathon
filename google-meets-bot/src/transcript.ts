import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Plain-text transcript, one line per utterance:
//   [00:01:02] Speaker Name: text
// This is one of the formats the Callback dashboard's parser accepts
// (src/lib/parse.ts), so the file can be uploaded there as-is.

const pad = (n: number) => String(n).padStart(2, '0')

function hms(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

export class Transcript {
  readonly path: string
  private lines = 0

  constructor(meetCode: string, start = new Date(), dir = 'transcripts') {
    mkdirSync(dir, { recursive: true })
    const d = start
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`
    this.path = join(dir, `${stamp}_${meetCode}.txt`)
    writeFileSync(this.path, `Google Meet ${meetCode}\n${d.toISOString()}\n\n`)
  }

  writeAt(speaker: string, relativeSec: number, text: string): void {
    const line = `[${hms(relativeSec)}] ${speaker}: ${text}`
    appendFileSync(this.path, line + '\n')
    this.lines++
    console.log(line)
  }

  get count(): number {
    return this.lines
  }
}
