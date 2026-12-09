// Per-call view of the study list: the tracked speaker's sentences worth
// improving in one call, each once with all its fixes applied, and the phrases to learn.
import type { NativeLanguage, Phrase, State, Transcript, Translation } from '../types'
import { NATIVE_LANGUAGES } from './sentences'
import type { TranslateInput, TranslateOutput } from '../../shared/translate-contract.ts'

export interface Fix {
  phrase: Phrase
  weak: string // the wording to replace, inside the original sentence
}

export interface Improvement {
  id: string
  time: string
  original: string // the sentence as said
  improved: string | null // with every fix applied; null when no fix could be applied in place
  fixes: Fix[]
}

const sentences = (text: string) => text.split(/(?<=[.!?…])\s+/)
export const sentenceWith = (text: string, part: string) => sentences(text).find((s) => s.toLowerCase().includes(part.toLowerCase())) ?? text
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const PREPOSITIONS = new Set(['about', 'on', 'of', 'for', 'to', 'with', 'in', 'at'])

/**
 * Swap the weak wording for the phrase. A capital letter carries over only at
 * the start of the sentence, and a preposition the phrase already ends with
 * isn't repeated ("do a decision about" → "make a call on", not "… on about").
 */
export function applyFix(sentence: string, weak: string, phrase: string): string | null {
  const re = new RegExp(`${escape(weak)}(\\s+(\\w+))?`, 'i')
  const m = sentence.match(re)
  if (!m || m.index === undefined) return null
  const atStart = sentence.slice(0, m.index).trim() === ''
  // Mid-sentence, a phrase written with a capital ("My take is that") starts lower-case, except "I".
  const text = atStart ? phrase[0].toUpperCase() + phrase.slice(1) : /^I\b/.test(phrase) ? phrase : phrase[0].toLowerCase() + phrase.slice(1)
  const lastWord = phrase.split(/\s+/).at(-1)!.toLowerCase()
  const next = m[2]
  const keepNext = next && !(PREPOSITIONS.has(lastWord) && PREPOSITIONS.has(next.toLowerCase()))
  return sentence.slice(0, m.index) + text + (keepNext ? m[1] : '') + sentence.slice(m.index + m[0].length)
}

export function improvementsFor(t: Transcript, state: State): Improvement[] {
  const bySentence = new Map<string, { time: string; original: string; fixes: Fix[]; aiImproved?: string }>()
  for (const p of state.phrases) {
    if (p.status === 'rejected') continue
    for (const o of p.occurrences) {
      if (o.transcriptId !== t.id) continue
      const weak = p.ai ? p.ai.originalExpression : o.weak
      const original = p.ai && o.quote.includes(p.ai.originalSentence) ? p.ai.originalSentence : sentenceWith(o.quote, weak)
      const key = `${o.time}|${original}`
      const entry = bySentence.get(key) ?? { time: o.time, original, fixes: [] }
      if (!entry.fixes.some((f) => f.phrase.id === p.id)) entry.fixes.push({ phrase: p, weak })
      // The AI's own rewrite holds the phrase as found; after a hand edit the fix is applied in place instead.
      if (p.ai && !p.edited && original === p.ai.originalSentence) entry.aiImproved = p.ai.improvedSentence
      bySentence.set(key, entry)
    }
  }
  const out: Improvement[] = []
  for (const [id, e] of bySentence) {
    let improved: string | null = e.original
    if (e.aiImproved && e.fixes.length === 1) improved = e.aiImproved // the AI's own rewrite
    else
      for (const f of e.fixes) {
        const next: string | null = improved && applyFix(improved, f.weak, f.phrase.text)
        if (next) improved = next
      }
    if (improved === e.original) improved = null
    out.push({ id, time: e.time, original: e.original, improved, fixes: e.fixes })
  }
  return out.sort((a, b) => a.time.localeCompare(b.time))
}

export const translationKey = (native: NativeLanguage, improved: string) => `${native}|${improved}`

/** Translates improved sentences into the mother tongue via /api/translate. Throws with a readable message on failure. */
export async function translateImprovements(native: NativeLanguage, items: Improvement[]): Promise<Record<string, Translation>> {
  const todo = items.filter((i) => i.improved).slice(0, 40)
  const body: TranslateInput = {
    native_language: NATIVE_LANGUAGES[native],
    items: todo.map((i, n) => ({ id: String(n), sentence: i.improved!, phrases: i.fixes.map((f) => f.phrase.text) })),
  }
  const r = await fetch('api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const json = (await r.json().catch(() => ({}))) as Partial<TranslateOutput> & { message?: string }
  if (!r.ok || !Array.isArray(json.items)) throw new Error(json.message ?? `Translation failed (${r.status})`)
  const entries: Record<string, Translation> = {}
  for (const res of json.items) {
    const i = todo[Number(res.id)]
    if (!i || typeof res.translation !== 'string') continue
    const phrases: Record<string, string> = {}
    i.fixes.forEach((f, k) => {
      const tr = res.phrase_translations?.[k]
      if (tr) phrases[f.phrase.text] = tr
    })
    entries[translationKey(native, i.improved!)] = { text: res.translation, phrases }
  }
  return entries
}
