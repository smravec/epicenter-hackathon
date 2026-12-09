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
  improved: string // with every fix that applies; sentences with none are left out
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

/**
 * The wording change Claude made in its own rewrite, word by word: "discuss about it" →
 * "discuss it" gives { from: "discuss about", to: "discuss" }. Reused on the phrase's other
 * sentences, so "discuss (something)" is never pasted in literally.
 */
export function aiSwap(p: Phrase): { from: string; to: string } | null {
  const a = p.ai
  if (!a || p.edited) return null
  const x = a.originalSentence.split(/\s+/)
  const y = a.improvedSentence.split(/\s+/)
  let start = 0
  while (start < x.length && start < y.length && x[start].toLowerCase() === y[start].toLowerCase()) start++
  let end = 0
  while (end < x.length - start && end < y.length - start && x[x.length - 1 - end].toLowerCase() === y[y.length - 1 - end].toLowerCase()) end++
  const strip = (w: string[]) => w.join(' ').replace(/^[^\w']+|[^\w']+$/g, '')
  const from = strip(x.slice(start, x.length - end))
  const to = strip(y.slice(start, y.length - end))
  // Widen a bare insertion or deletion with the word before it, so there is something to find.
  if (!from || !to) {
    if (start === 0) return null
    return { from: strip(x.slice(start - 1, x.length - end)), to: strip(y.slice(start - 1, y.length - end)) }
  }
  return { from, to }
}

// A phrase written as a pattern ("discuss (something)") can't be pasted into a sentence as is.
const isPattern = (text: string) => /[()]|\b(something|someone|somebody)\b/i.test(text)

function swapIn(sentence: string, from: string, to: string): string | null {
  const re = new RegExp(`(^|[^\\w])(${escape(from)})(?=$|[^\\w])`, 'i')
  const m = sentence.match(re)
  if (!m || m.index === undefined) return null
  const at = m.index + m[1].length
  const atStart = sentence.slice(0, at).trim() === ''
  const text = atStart ? to[0].toUpperCase() + to.slice(1) : /^[A-Z]/.test(m[2]) && !/^I\b/.test(to) ? to : to[0].toLowerCase() + to.slice(1)
  return sentence.slice(0, at) + text + sentence.slice(at + m[2].length)
}

/** The weak wording of a phrase as found in this sentence. */
export function weakIn(p: Phrase, sentence: string, fallback: string): string {
  const swap = aiSwap(p)
  if (swap && sentence.toLowerCase().includes(swap.from.toLowerCase())) return swap.from
  return p.ai ? p.ai.originalExpression : fallback
}

/** The sentence with the phrase's fix applied, or null when it can't be applied cleanly. */
export function fixSentence(p: Phrase, sentence: string, weak: string): string | null {
  const a = p.ai
  if (a && !p.edited && sentence.trim() === a.originalSentence.trim()) return a.improvedSentence
  const swap = aiSwap(p)
  const swapped = swap && swapIn(sentence, swap.from, swap.to)
  if (swapped) return swapped
  if (isPattern(p.text)) return null
  return applyFix(sentence, weak, p.text)
}

const norm = (s: string) => s.toLowerCase().replace(/[^\w\s']/g, '').replace(/\s+/g, ' ').trim()

/**
 * The tracked speaker's sentences worth improving in one call: each sentence once, with every
 * fix that applies to it. Sentences with no clean correction are left out.
 */
export function improvementsFor(t: Transcript, state: State): Improvement[] {
  const entries: { time: string; original: string; fixes: Fix[] }[] = []
  for (const p of state.phrases) {
    if (p.status === 'rejected') continue
    for (const o of p.occurrences) {
      if (o.transcriptId !== t.id) continue
      const guess = p.ai ? p.ai.originalExpression : o.weak
      const original = p.ai && o.quote.includes(p.ai.originalSentence) ? p.ai.originalSentence : sentenceWith(o.quote, weakIn(p, o.quote, guess))
      const weak = weakIn(p, original, guess)
      // The same sentence found twice (once with the words before it) is one entry.
      const same = entries.find((e) => e.time === o.time && (norm(e.original).includes(norm(original)) || norm(original).includes(norm(e.original))))
      if (same) {
        if (original.length < same.original.length) same.original = original
        if (!same.fixes.some((f) => f.phrase.id === p.id)) same.fixes.push({ phrase: p, weak })
      } else entries.push({ time: o.time, original, fixes: [{ phrase: p, weak }] })
    }
  }
  const out: Improvement[] = []
  const seen = new Set<string>()
  for (const e of entries) {
    let improved = e.original
    const applied: Fix[] = []
    for (const f of e.fixes) {
      const next = fixSentence(f.phrase, improved, f.weak)
      if (next && next !== improved) {
        improved = next
        applied.push(f)
      }
    }
    const key = norm(e.original)
    if (!applied.length || improved === e.original || seen.has(key)) continue
    seen.add(key)
    out.push({ id: `${e.time}|${e.original}`, time: e.time, original: e.original, improved, fixes: applied })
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
