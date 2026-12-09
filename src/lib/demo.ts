// Demo data: a simulated practice history for the top phrases, run through the
// real learning model, so the Study list opens with some phrases strong, some
// weak, some due and one learnt. Every simulated answer is tagged DEMO_SAID.

import { byPriority } from './session'
import { exerciseFor, gradeAnswer, isLearnt, nextDue, record, setClock } from './model'
import { UNIT_MS, fitToSchedule } from './schedule'
import type { Phrase, State } from '../types'
import { sampleActivity } from './activity'
import { extraPhrases } from './extraSamples'
import { fixSentence, weakIn } from './improvements'

export const DEMO_SAID = '(demo history)'

/** The sample phrase the demo learns first and puts up as the meeting challenge on Home. */
export const CHALLENGE_PHRASE = 'a top priority'
const isChallenge = (p: Phrase) => p.text.trim().toLowerCase() === CHALLENGE_PHRASE

// One answer pattern per phrase, best phrase first: ✓ right, ✗ missed one word.
const PATTERNS = ['✓✓✓✓✓✓✓', '✓✓✓✓✓✓✓', '✓✗✓✓✓✓✓✓', '✓✓✓✓', '✓✗✓✓', '✓✓✓', '✓✓✗', '✗✓✓', '✓✓', '✗✓', '✓✗', '✗✗✓', '✓']

// How far into its next half-life each phrase is today: > 1 means it is already due.
const LAG = [0.4, 0.4, 0.4, 0.7, 1.3, 0.6, 0.5, 0.8, 0.3, 1.6, 0.9, 1.1, 0.25]

/** Replays answer patterns through the model, each phrase practised whenever the model says it is due. Mutates `model`. */
function replay(model: State['model'], picked: Phrase[], start: number[], dayMs: number, until: number, patterns: string[] = PATTERNS) {
  const plan = picked.map((p, i) => ({ p, left: [...patterns[i]], at: start[i], attempts: [] as Phrase['attempts'] }))
  for (;;) {
    const v = plan.filter((x) => x.left.length && x.at < until).sort((a, b) => a.at - b.at)[0]
    if (!v) break
    const right = v.left.shift() === '✓'
    const said = right ? v.p.text : v.p.text.split(/\s+/).slice(0, -1).join(' ')
    const graded = gradeAnswer(v.p.text, said)
    record(model, v.p.text, exerciseFor(model, v.p.text, v.at).type, graded, v.at, true)
    v.attempts.push({ at: v.at, correct: graded.correct, said: DEMO_SAID })
    v.at = Math.max(v.at + dayMs / 4, nextDue(model, v.p.text))
  }
  return plan
}

export function seedPractice(s: State, now: number): State {
  // The challenge phrase goes first, so it gets a fully learnt history.
  const picked = s.phrases
    .filter((p) => p.status === 'new')
    .sort((a, b) => Number(isChallenge(b)) - Number(isChallenge(a)) || byPriority(a, b))
    .slice(0, PATTERNS.length)
  return { ...simulate(s, now, picked, PATTERNS, LAG), demoActivity: sampleActivity(now, s.settings.days) }
}

// For Claude's phrases: two learnt, then a mix still in study (a third learnt further down).
const AI_PATTERNS = ['✓✓✓✓✓✓✓', '✓✗✓✓✓✓✓✓', '✓✓✗', '✗✓', '✓✗', '✓✓', '✗✗✓', '✓', '✓✓✓✓✓✓✓', '✓✗✓']
const AI_LAG = [0.4, 0.4, 0.5, 1.6, 0.9, 0.3, 1.1, 0.25, 0.4, 0.8]

/** Sample history for phrases Claude found: the top ones practised (some learnt), the last few left as new discoveries. */
export function seedAi(s: State, now: number): State {
  const found = s.phrases.filter((p) => p.status === 'new' && p.ai).sort(byPriority)
  const picked = found.slice(0, Math.min(AI_PATTERNS.length, Math.max(0, found.length - 3)))
  return { ...simulate(s, now, picked, AI_PATTERNS, AI_LAG), demoActivity: s.demoActivity ?? sampleActivity(now, s.settings.days) }
}

/** Sample uses in meetings: most learnt phrases were used 1–3 times, a few phrases still in study once. The quote is the meeting sentence with the phrase put in. */
export function seedUsage(s: State): State {
  if (!s.transcripts.length) return { ...s, usageSeeded: true }
  const latest = s.transcripts.slice(-4)
  let li = 0
  let ai = 0
  const phrases = s.phrases.map((p) => {
    if (p.usedIn.length || (p.status !== 'learnt' && p.status !== 'active')) return p
    const n = p.status === 'learnt' ? [2, 1, 3, 0, 1, 2][li++ % 6] : [1, 0, 0][ai++ % 3]
    if (!n) return p
    const o = p.occurrences[0]
    const quote = (o && fixSentence(p, o.quote, weakIn(p, o.quote, o.weak))) || p.ai?.improvedSentence || `So ${p.text}, as we discussed.`
    const usedIn = Array.from({ length: n }, (_, k) => {
      const t = latest[(k + li + ai) % latest.length]
      return { transcriptId: t.id, time: `00:${String(10 + k * 7).padStart(2, '0')}:${String((li * 11 + k * 23) % 60).padStart(2, '0')}`, quote }
    })
    return { ...p, usedIn }
  })
  return { ...s, phrases, usageSeeded: true }
}

/** Adds the extra sample expressions: learnt ones with a full history, active ones part-way, the rest left in the backlog. */
export function seedExtras(s: State, now: number): State {
  const extras = extraPhrases(s, now)
  const withExtras: State = { ...s, phrases: [...s.phrases, ...extras.map((x) => x.phrase)], extrasSeeded: true }
  const learnt = extras.filter((x) => x.group === 'learnt').map((x) => x.phrase)
  const active = extras.filter((x) => x.group === 'active').map((x) => x.phrase)
  const activePatterns = ['✓✓✗', '✗✓', '✓✓✓', '✓✗', '✓']
  const activeLag = [0.5, 1.3, 0.8, 1.1, 0.3]
  return simulate(
    withExtras,
    now,
    [...learnt, ...active],
    [...learnt.map(() => '✓✓✓✓✓✓✓'), ...active.map((_, i) => activePatterns[i % activePatterns.length])],
    [...learnt.map(() => 0.4), ...active.map((_, i) => activeLag[i % activeLag.length])],
  )
}

/** Gives `picked` a practice history from `patterns`, each ending `lags` half-lives before now. */
function simulate(s: State, now: number, picked: Phrase[], patterns: string[], lags: number[]): State {
  setClock(s.settings)
  const dayMs = s.settings.firstInterval * UNIT_MS[s.settings.unit] // one model day, as in setClock
  // Place each history so it ends LAG half-lives before now. Phrases share words, so
  // replay the whole history a few times and nudge each start until the timing fits.
  const start = picked.map(() => now)
  for (let pass = 0; pass < 6; pass++) {
    const trial = replay(structuredClone(s.model), picked, start, dayMs, Infinity, patterns)
    trial.forEach((v, i) => {
      const last = v.attempts.at(-1)!.at
      start[i] -= last + lags[i] * (v.at - last) - now // v.at is the next due time after the last answer
    })
  }
  const model = structuredClone(s.model)
  const attempts = new Map(replay(model, picked, start, dayMs, now, patterns).map((v) => [v.p.id, v.attempts]))

  return {
    ...s,
    model,
    phrases: s.phrases.map((p) => {
      const a = attempts.get(p.id)
      if (!a?.length) return p
      const last = a.at(-1)!
      const base = { ...p, attempts: a, startedAt: a[0].at, acceptedAt: p.acceptedAt ?? a[0].at, stage: a.length - 1 - a.findLastIndex((x) => !x.correct) }
      if (last.correct && isLearnt(model, p.text, s.settings)) return { ...base, status: 'learnt' as const, learntAt: last.at, learntVia: 'drills' as const, nextDue: undefined }
      return { ...base, status: 'active' as const, nextDue: fitToSchedule(nextDue(model, p.text), s.settings) }
    }),
  }
}
