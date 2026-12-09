// Demo data: a simulated practice history for the top phrases, run through the
// real learning model, so the Study list opens with some phrases strong, some
// weak, some due and one learnt. Every simulated answer is tagged DEMO_SAID.

import { byPriority } from './session'
import { exerciseFor, gradeAnswer, isLearnt, nextDue, record, setClock } from './model'
import { UNIT_MS, fitToSchedule } from './schedule'
import type { Phrase, State } from '../types'
import { sampleActivity } from './activity'

export const DEMO_SAID = '(demo history)'

/** The sample phrase the demo learns first and puts up as the meeting challenge on Home. */
export const CHALLENGE_PHRASE = 'my take is that'
const isChallenge = (p: Phrase) => p.text.trim().toLowerCase() === CHALLENGE_PHRASE

// One answer pattern per phrase, best phrase first: ✓ right, ✗ missed one word.
const PATTERNS = ['✓✓✓✓✓✓✓', '✓✓✓✓✓✓✓', '✓✗✓✓✓✓✓✓', '✓✓✓✓', '✓✗✓✓', '✓✓✓', '✓✓✗', '✗✓✓', '✓✓', '✗✓', '✓✗', '✗✗✓', '✓']

// How far into its next half-life each phrase is today: > 1 means it is already due.
const LAG = [0.4, 0.4, 0.4, 0.7, 1.3, 0.6, 0.5, 0.8, 0.3, 1.6, 0.9, 1.1, 0.25]

/** Replays answer patterns through the model, each phrase practised whenever the model says it is due. Mutates `model`. */
function replay(model: State['model'], picked: Phrase[], start: number[], dayMs: number, until: number) {
  const plan = picked.map((p, i) => ({ p, left: [...PATTERNS[i]], at: start[i], attempts: [] as Phrase['attempts'] }))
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
  setClock(s.settings)
  const dayMs = s.settings.firstInterval * UNIT_MS[s.settings.unit] // one model day, as in setClock
  // The challenge phrase goes first, so it gets a fully learnt history.
  const picked = s.phrases
    .filter((p) => p.status === 'new')
    .sort((a, b) => Number(isChallenge(b)) - Number(isChallenge(a)) || byPriority(a, b))
    .slice(0, PATTERNS.length)
  // Place each history so it ends LAG half-lives before now. Phrases share words, so
  // replay the whole history a few times and nudge each start until the timing fits.
  const start = picked.map(() => now)
  for (let pass = 0; pass < 6; pass++) {
    const trial = replay(structuredClone(s.model), picked, start, dayMs, Infinity)
    trial.forEach((v, i) => {
      const last = v.attempts.at(-1)!.at
      start[i] -= last + LAG[i] * (v.at - last) - now // v.at is the next due time after the last answer
    })
  }
  const model = structuredClone(s.model)
  const attempts = new Map(replay(model, picked, start, dayMs, now).map((v) => [v.p.id, v.attempts]))

  return {
    ...s,
    demoActivity: sampleActivity(now, s.settings.days),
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
