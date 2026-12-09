// Adapter between the app and learning-model/ (Duolingo-style HLR + Birdbrain).
// The model sees phrases with contractions expanded, so "that's" and "that is" are the same words.

import { chooseExercise, dueAt, grade, newModel, recordAnswer, wordRecall, type Graded, type ModelState } from '../../learning-model/lesson.ts'
import type { ExerciseType } from '../../learning-model/birdbrain.ts'
import { PRIOR, TIME, halfLife } from '../../learning-model/hlr.ts'
import { normalize } from './analyze'
import { UNIT_MS } from './schedule'
import type { Settings } from '../types'

export { newModel, type Graded, type ModelState, type ExerciseType }

const CONTRACTIONS: [RegExp, string][] = [
  [/\bthat's\b/g, 'that is'], [/\bit's\b/g, 'it is'], [/\blet's\b/g, 'let us'], [/\bi'll\b/g, 'i will'],
  [/\bwe'll\b/g, 'we will'], [/\bcan't\b/g, 'cannot'], [/\bisn't\b/g, 'is not'], [/\bdon't\b/g, 'do not'],
  [/\bwe're\b/g, 'we are'], [/\bi'm\b/g, 'i am'], [/\bwon't\b/g, 'will not'],
]
export const canon = (s: string) => CONTRACTIONS.reduce((t, [re, to]) => t.replace(re, to), normalize(s))
const item = (text: string) => ({ text: canon(text) })

/**
 * One model "day" = the repetition interval from Settings (1 minute by default),
 * so a brand-new phrase stays fresh for one interval and the demo runs in minutes.
 */
export function setClock(s: Settings) {
  TIME.dayMs = s.firstInterval * UNIT_MS[s.unit]
}

export const gradeAnswer = (phrase: string, said: string): Graded => grade(item(phrase).text.split(' '), canon(said))

/** Birdbrain's pick for how much help to give: show the phrase, show it with a gap, or hide it. */
export function exerciseFor(model: ModelState, phrase: string, now: number) {
  const e = chooseExercise(model, item(phrase), now)
  const shown = e.type === 'repeat' ? phrase : e.type === 'gap' ? gapped(phrase, e.tested[0]) : null
  return { type: e.type, shown, pCorrect: e.pCorrect }
}

function gapped(phrase: string, word: string) {
  let done = false
  return phrase
    .split(/\s+/)
    .map((tok) => (!done && canon(tok).split(' ').includes(word) ? ((done = true), '___') : tok))
    .join(' ')
}

export function record(model: ModelState, phrase: string, type: ExerciseType, graded: Graded, now: number, firstTry: boolean) {
  recordAnswer(model, item(phrase), type, graded, now, firstTry)
}

export const nextDue = (model: ModelState, phrase: string) => dueAt(model, item(phrase))

/** Weakest word of the phrase: its recall now and half-life in ms. */
export function memory(model: ModelState, phrase: string, now: number) {
  const w = wordRecall(model, item(phrase), now)[0]
  return w && model.words[w.word] ? { word: w.word, p: w.p, halfLifeMs: w.h * TIME.dayMs } : null
}

/**
 * Learnt once the weakest word's half-life reaches what `steps` clean right answers
 * give under the starting weights (steps = 5 → about 20 model days).
 */
export function isLearnt(model: ModelState, phrase: string, s: Settings) {
  const target = 2 ** (PRIOR.bias + PRIOR.right * Math.sqrt(1 + s.steps) + PRIOR.wrong)
  return item(phrase)
    .text.split(' ')
    .every((w) => model.words[w] && halfLife(model.hlr, w, model.words[w]) >= target)
}

/**
 * How far a phrase is on the way to learnt, 0…1: the weakest word's half-life on a log scale,
 * from where a new phrase starts to the half-life isLearnt asks for.
 */
export function learnProgress(model: ModelState, phrase: string, s: Settings) {
  const start = PRIOR.bias + PRIOR.right + PRIOR.wrong // log2 half-life before any right answer
  const target = PRIOR.bias + PRIOR.right * Math.sqrt(1 + s.steps) + PRIOR.wrong
  const words = item(phrase).text.split(' ')
  const each = words.map((w) => (model.words[w] ? (Math.log2(halfLife(model.hlr, w, model.words[w])) - start) / (target - start) : 0))
  return Math.min(1, Math.max(0, Math.min(...each)))
}

/** Half-life (ms) after 0, 1, … steps−1 clean right answers under the starting weights: the expected ladder for a new phrase. */
export function expectedGaps(s: Settings): number[] {
  const dayMs = s.firstInterval * UNIT_MS[s.unit]
  return Array.from({ length: s.steps }, (_, k) => 2 ** (PRIOR.bias + PRIOR.right * Math.sqrt(1 + k) + PRIOR.wrong) * dayMs)
}
