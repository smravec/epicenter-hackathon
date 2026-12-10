import type { Line, Transcript } from '../types'

const TIME = String.raw`\d{1,2}:\d{2}(?::\d{2})?`

// Read.ai exports come in a few shapes; accept the common ones:
//   "Anna Petrova  00:00:11" on its own line, then the text on following lines
//   "Anna Petrova (00:00:11): text"
//   "[00:00:11] Anna Petrova: text"  or  "00:00:11 Anna Petrova: text"
//   "Anna Petrova: text"
const blockHeader = new RegExp(String.raw`^([^:\d\[][^:]{0,58}?)\s+(${TIME})\s*$`)
const parenInline = new RegExp(String.raw`^([^:(\[]{1,60}?)\s*\((${TIME})\)\s*:?\s*(.*)$`)
const timeFirst = new RegExp(String.raw`^\[?(${TIME})\]?\s+([^:]{1,60}):\s*(.*)$`)
const plainInline = /^([A-Z][\w .'-]{0,40}):\s+(.+)$/

export function parseTranscript(raw: string, fileName: string): Omit<Transcript, 'id' | 'uploadedAt'> {
  const rows = raw.replace(/\r/g, '').split('\n')
  const header: string[] = []
  const lines: Line[] = []
  const cur: { line: Line | null } = { line: null }

  const push = (l: Line) => {
    if (cur.line && cur.line.text.trim()) lines.push(cur.line)
    cur.line = l
  }

  for (const row of rows) {
    const s = row.trim()
    if (!s) continue
    let m: RegExpMatchArray | null
    if ((m = s.match(parenInline))) push({ speaker: m[1].trim(), time: m[2], text: m[3] })
    else if ((m = s.match(timeFirst))) push({ speaker: m[2].trim(), time: m[1], text: m[3] })
    else if ((m = s.match(blockHeader))) push({ speaker: m[1].trim(), time: m[2], text: '' })
    else if ((m = s.match(plainInline)) && (cur.line || header.length > 0)) push({ speaker: m[1].trim(), time: '', text: m[2] })
    else if (cur.line) cur.line.text = (cur.line.text + ' ' + s).trim()
    else header.push(s)
  }
  push({ speaker: '', time: '', text: '' })

  const dateLine = header.find((h) => !Number.isNaN(Date.parse(h)))
  const title = header.find((h) => h !== dateLine) ?? fileName.replace(/\.[^.]+$/, '')
  return { title, date: dateLine ?? '', fileName, lines }
}

/** Speakers of one call, in order of first appearance. */
export const callSpeakers = (t: Transcript) => [...new Set(t.lines.map((l) => l.speaker))]

/**
 * Whose speech is analyzed in this call: the speaker picked for it when it was added,
 * otherwise the learner. Empty when that person doesn't speak in the call.
 */
export function trackedSpeaker(t: Transcript, learner: string): string {
  const speakers = callSpeakers(t)
  if (t.speaker && speakers.includes(t.speaker)) return t.speaker
  return speakers.includes(learner) ? learner : ''
}

export function speakersOf(transcripts: Transcript[]): string[] {
  const set = new Set<string>()
  for (const t of transcripts) for (const l of t.lines) set.add(l.speaker)
  return [...set]
}
