// Demo data: the sample call and its nine expressions, all in active study with a short
// simulated practice history run through the real learning model, five of them due now.
// Every simulated answer is tagged DEMO_SAID.

import { exerciseFor, gradeAnswer, isLearnt, nextDue, record, setClock } from './model'
import { UNIT_MS, fitToSchedule } from './schedule'
import type { Phrase, State, Transcript } from '../types'
import { sampleActivity } from './activity'
import { demoPhrases, isDemoPhrase } from './demoVocabulary'

export const DEMO_SAID = '(demo history)'

/** The sample phrase the demo learns first and puts up as the meeting challenge on Home. */
export const CHALLENGE_PHRASE = 'make a decision'

/** Replays answer patterns through the model, each phrase practised whenever the model says it is due. Mutates `model`. */
function replay(model: State['model'], picked: Phrase[], start: number[], dayMs: number, until: number, patterns: string[]) {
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

/**
 * A new dashboard: the one sample call and its nine expressions (src/lib/demoVocabulary.ts),
 * with practice sentences already written, so nothing has to be generated. All are in active
 * study: the first five are due now, the other four come up later.
 */
export function seedDemo(s: State, t: Transcript, now: number): State {
  const transcript: Transcript = { ...t, sample: true, consent: true }
  const demo = demoPhrases(transcript, s.settings.native, now)
  const base: State = {
    ...s,
    learner: s.learner || 'Anna Petrova',
    transcripts: [...s.transcripts.filter((x) => !x.sample), transcript],
    phrases: [...s.phrases.filter((p) => !isDemoPhrase(p)), ...demo],
    demoActivity: s.demoActivity ?? sampleActivity(now, s.settings.days),
  }
  // Short histories, so the progress bars differ but nothing is learnt yet.
  const patterns = ['✓✓', '✓✗✓', '✗✓', '✓', '✓✗', '✓✓', '✗✓', '✓', '✓✗']
  const state = simulate(base, now, demo, patterns, demo.map(() => 1.2))
  // All in active study and all due now, in list order, so a first-time visitor can practise
  // straight away: the first session takes as many as Settings allow, the next one the rest.
  const order = new Map(demo.map((p, i) => [p.id, i]))
  const phrases = state.phrases.map((p) => {
    const i = order.get(p.id)
    if (i === undefined) return p
    return { ...p, status: 'active' as const, learntAt: undefined, learntVia: undefined, nextDue: now - (demo.length - i) * 1000 }
  })
  return { ...state, phrases }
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
