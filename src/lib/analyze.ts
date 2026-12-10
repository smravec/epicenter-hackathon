import type { Occurrence, Phrase, Priority, Transcript } from '../types'
import { RULES } from './rules'
import { trackedSpeaker } from './parse'

const W = { domainFit: 0.4, frequency: 0.3, weakness: 0.3 }

export const normalize = (s: string) =>
  s.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()

function corpusText(transcripts: Transcript[]) {
  return normalize(transcripts.flatMap((t) => t.lines.map((l) => l.text)).join(' '))
}

function domainFit(keywords: string[], corpus: string) {
  if (keywords.length === 0) return 0.5
  const hits = keywords.filter((k) => corpus.includes(k)).length
  return 0.3 + 0.7 * (hits / keywords.length)
}

function priority(fit: number, freq: number, weak: number): Priority {
  const score = Math.round(100 * (W.domainFit * fit + W.frequency * freq + W.weakness * weak))
  return { domainFit: fit, frequency: freq, weakness: weak, score }
}

const contentWords = (s: string) => normalize(s).split(' ').filter((w) => w.length > 3)

export function manualPriority(text: string, transcripts: Transcript[]): Priority {
  const corpus = corpusText(transcripts)
  const words = contentWords(text)
  const fit = words.length ? 0.3 + 0.7 * (words.filter((w) => corpus.includes(w)).length / words.length) : 0.5
  return priority(fit, 0.3, 0.5)
}

/**
 * Rule-based finder: re-scan every call for the learner's weak spots and merge
 * the result into the phrase list. With rules off (the AI analysis has taken
 * over) it only refreshes phrases the learner has started on or removed.
 */
export function reanalyze(phrases: Phrase[], transcripts: Transcript[], learner: string, now: number, rules = true): Phrase[] {
  const corpus = corpusText(transcripts)
  const found = new Map<string, Occurrence[]>()
  for (const t of transcripts) {
    if (t.sample) continue // the sample call comes with its own expressions (src/lib/demoVocabulary.ts)
    const speaker = trackedSpeaker(t, learner)
    for (const l of t.lines) {
      if (!speaker || l.speaker !== speaker) continue
      for (const r of RULES) {
        for (const m of l.text.matchAll(r.pattern)) {
          const list = found.get(r.id) ?? []
          list.push({ transcriptId: t.id, time: l.time, quote: l.text, weak: m[0] })
          found.set(r.id, list)
        }
      }
    }
  }

  const byRule = new Map(phrases.filter((p) => p.ruleId).map((p) => [p.ruleId!, p]))
  const out: Phrase[] = []
  for (const p of phrases) {
    if (p.source === 'ai') {
      out.push(p) // owned by the AI analysis (src/lib/ai.ts)
      continue
    }
    if (p.source === 'manual') {
      out.push({ ...p, priority: manualPriority(p.text, transcripts) })
      continue
    }
    const occ = found.get(p.ruleId!) ?? []
    // A phrase not practised yet with no evidence left (call removed, learner changed) disappears.
    if ((occ.length === 0 || !rules) && (p.status === 'new' || p.status === 'rejected')) continue
    const r = RULES.find((x) => x.id === p.ruleId)!
    out.push({ ...p, occurrences: occ, priority: priority(domainFit(r.keywords, corpus), Math.min(1, occ.length / 4), r.weakness) })
  }
  for (const r of RULES) {
    const occ = found.get(r.id)
    if (!rules || !occ || byRule.has(r.id)) continue
    out.push({
      id: crypto.randomUUID(),
      text: r.better,
      ruleId: r.id,
      why: r.why,
      source: 'auto',
      status: 'new',
      priority: priority(domainFit(r.keywords, corpus), Math.min(1, occ.length / 4), r.weakness),
      occurrences: occ,
      createdAt: now,
      stage: 0,
      attempts: [],
      usedIn: [],
    })
  }
  return out
}

/** Phrases the learner was studying that now appear in their own speech (the call's tracked speaker) in a newly uploaded call. */
export function detectUsage(phrases: Phrase[], t: Transcript, learner: string, now: number): Phrase[] {
  const speaker = trackedSpeaker(t, learner)
  const lines = speaker ? t.lines.filter((l) => l.speaker === speaker) : []
  return phrases.map((p) => {
    if (p.status === 'rejected') return p
    // Only calls uploaded after the phrase joined the list count as using it.
    if ((p.acceptedAt ?? p.createdAt) > t.uploadedAt) return p
    const needle = normalize(p.text)
    const hit = lines.find((l) => normalize(l.text).includes(needle))
    if (!hit) return p
    const usedIn = [...p.usedIn, { transcriptId: t.id, time: hit.time, quote: hit.text }]
    if (p.status === 'learnt') return { ...p, usedIn }
    return { ...p, usedIn, status: 'learnt', learntAt: now, learntVia: 'call' }
  })
}
