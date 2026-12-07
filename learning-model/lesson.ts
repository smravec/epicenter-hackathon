// Duolingo-style lessons over a list of phrases, driven by the two models:
// HLR decides which phrases are due (a phrase is as strong as its weakest word),
// Birdbrain picks the exercise type that is "just hard enough".

import * as bb from './birdbrain.ts'
import type { BirdbrainState, ExerciseType } from './birdbrain.ts'
import * as hlr from './hlr.ts'
import type { HlrState, WordMemory } from './hlr.ts'

export const LESSON = {
  size: 8, // exercises per lesson, before re-queued mistakes
  maxNew: 2, // new phrases introduced per lesson
  dueBelow: 0.5, // a word is due when predicted recall drops below this
  target: 0.8, // Birdbrain target P(correct): hard enough to learn, easy enough to stay motivated
}

/** Everything the models know, as plain JSON. */
export interface ModelState {
  hlr: HlrState
  bb: BirdbrainState
  words: Record<string, WordMemory> // the learner's history per word
  introduced: string[] // phrases already taught
}

export interface Phrase {
  text: string
  hint?: string // e.g. a translation or meaning, shown in recall exercises
}

export function newModel(): ModelState {
  return { hlr: hlr.newHlr(), bb: bb.newBirdbrain(), words: {}, introduced: [] }
}

// ---------- text ----------

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[’`]/g, "'")
    .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const words = (s: string) => (normalize(s) ? normalize(s).split(' ') : [])

/** Edit distance where swapping two neighbouring letters counts as one edit ("piont" → "point"). */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
    }
  }
  return d[a.length][b.length]
}

export type Mark = 'right' | 'typo' | 'missed'

export interface Graded {
  correct: boolean // no target word missed (typos are fine)
  marks: { word: string; mark: Mark; said?: string }[]
}

/**
 * Finds the target words inside the answer (the learner may say a whole
 * sentence around them) with a word-level alignment: extra words before, after
 * and in between are free, a target word with no match is missed, and a word
 * one edit off (5+ letters) counts as a typo.
 */
export function grade(target: string[], answerText: string): Graded {
  const a = words(answerText)
  const n = target.length
  const m = a.length
  const cost = (t: string, s: string) => (t === s ? 0 : t.length >= 5 && editDistance(t, s) <= 1 ? 0.25 : Infinity)
  // dp[i][j]: best cost matching target[0..i) using answer words up to j, start anywhere.
  const dp = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, () => (i === 0 ? 0 : Infinity)))
  const from: ('match' | 'miss' | 'skip')[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill('skip'))
  for (let i = 1; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      let best = dp[i - 1][j] + 1
      let how: 'match' | 'miss' | 'skip' = 'miss'
      if (j > 0) {
        const c = dp[i - 1][j - 1] + cost(target[i - 1], a[j - 1])
        if (c < best) [best, how] = [c, 'match']
        if (dp[i][j - 1] + 0.01 < best) [best, how] = [dp[i][j - 1] + 0.01, 'skip'] // extra answer word in between
      }
      dp[i][j] = best
      from[i][j] = how
    }
  }
  let j = dp[n].indexOf(Math.min(...dp[n]))
  const marks: Graded['marks'] = []
  for (let i = n; i > 0; ) {
    const how = from[i][j]
    if (how === 'skip') j--
    else if (how === 'miss') marks.unshift({ word: target[--i], mark: 'missed' })
    else {
      const said = a[--j]
      const word = target[--i]
      marks.unshift({ word, mark: said === word ? 'right' : 'typo', said })
    }
  }
  return { correct: marks.every((x) => x.mark !== 'missed'), marks }
}

// ---------- scheduling ----------

/** Predicted recall of every word of the phrase, weakest first. */
export function wordRecall(model: ModelState, phrase: Phrase, now: number) {
  return [...new Set(words(phrase.text))]
    .map((w) => ({ word: w, p: hlr.recall(model.hlr, w, model.words[w], now), h: hlr.halfLife(model.hlr, w, model.words[w]) }))
    .sort((x, y) => x.p - y.p)
}

/** A phrase is as strong as its weakest word. */
export const strength = (model: ModelState, phrase: Phrase, now: number) => wordRecall(model, phrase, now)[0]?.p ?? 0

export interface Exercise {
  phrase: Phrase
  type: ExerciseType
  tested: string[] // the words the answer is graded on
  prompt: string
  pCorrect: number // Birdbrain's prediction
}

/** Builds the exercise of the given type for a phrase. */
export function makeExercise(model: ModelState, phrase: Phrase, type: ExerciseType, now: number): Exercise {
  const all = words(phrase.text)
  let tested = all
  let prompt = `Say: "${phrase.text}"`
  if (type === 'gap') {
    const weakest = wordRecall(model, phrase, now)[0].word
    tested = [weakest]
    let blanked = false
    const shown = phrase.text
      .split(/\s+/)
      .map((tok) => (!blanked && normalize(tok) === weakest ? ((blanked = true), '___') : tok))
      .join(' ')
    prompt = `Fill the gap: "${shown}"`
  } else if (type === 'recall') {
    const first = phrase.text.split(/\s+/)[0]
    prompt = `Say the phrase${phrase.hint ? ` for "${phrase.hint}"` : ''}: "${first} …" (${all.length} words)`
  }
  return { phrase, type, tested, prompt, pCorrect: bb.pCorrect(model.bb, type, tested) }
}

/** Birdbrain's pick: the exercise type whose predicted P(correct) is closest to the target. New phrases are always shown first. */
export function chooseExercise(model: ModelState, phrase: Phrase, now: number): Exercise {
  if (!model.introduced.includes(phrase.text)) return makeExercise(model, phrase, 'repeat', now)
  const options = (['repeat', 'gap', 'recall'] as const).map((t) => makeExercise(model, phrase, t, now))
  return options.reduce((best, e) => (Math.abs(e.pCorrect - LESSON.target) < Math.abs(best.pCorrect - LESSON.target) ? e : best))
}

/** Due phrases weakest first, then up to `maxNew` new ones. If nothing is due, practise the weakest three. */
export function pickPhrases(model: ModelState, phrases: Phrase[], now: number): Phrase[] {
  const known = phrases
    .filter((p) => model.introduced.includes(p.text))
    .map((p) => ({ p, s: strength(model, p, now) }))
    .sort((x, y) => x.s - y.s)
  const due = known.filter((x) => x.s < LESSON.dueBelow).map((x) => x.p)
  const fresh = phrases.filter((p) => !model.introduced.includes(p.text)).slice(0, LESSON.maxNew)
  const picked = [...due.slice(0, LESSON.size - fresh.length), ...fresh]
  return picked.length ? picked : known.slice(0, 3).map((x) => x.p)
}

/** When the phrase comes due: the moment its weakest word's recall drops to 50% (one half-life after it was last practised). */
export function dueAt(model: ModelState, phrase: Phrase): number {
  return Math.min(
    ...[...new Set(words(phrase.text))].map((w) => {
      const mem = model.words[w]
      return mem ? mem.last + hlr.halfLife(model.hlr, w, mem) * hlr.TIME.dayMs : 0
    }),
  )
}

/**
 * Records one answer for apps that run their own exercise UI instead of `Lesson`.
 * Birdbrain learns from every answer; HLR only from the first try of a session
 * (a retry right after a mistake must not make the word look stronger).
 * Mutates `model`.
 */
export function recordAnswer(model: ModelState, phrase: Phrase, type: ExerciseType, graded: Graded, now: number, firstTry: boolean) {
  bb.train(model.bb, type, graded.marks.map((m) => m.word), graded.correct)
  if (firstTry) {
    for (const { word, mark } of graded.marks) {
      const mem = model.words[word]
      const right = mark !== 'missed'
      const days = mem ? (now - mem.last) / hlr.TIME.dayMs : 0
      // Same word twice in one sitting (shared by two phrases): count it, but it says nothing about forgetting.
      if (mem && days >= hlr.MIN_HALF_LIFE) hlr.train(model.hlr, word, mem, right ? 1 : 0, days)
      model.words[word] = { seen: (mem?.seen ?? 0) + 1, right: (mem?.right ?? 0) + (right ? 1 : 0), last: now }
    }
  }
  if (!model.introduced.includes(phrase.text)) model.introduced.push(phrase.text)
}

// ---------- the lesson ----------

export interface Feedback {
  exercise: Exercise
  graded: Graded
  requeued: boolean
}

/**
 * One lesson. Birdbrain learns after every answer; a wrong answer puts the same
 * exercise back at the end of the lesson until it is answered right. HLR learns
 * once per word per lesson in `finish()`, because the paper's unit is a practice
 * session (p = share of right answers in the session, Δ = days since the last one).
 */
export class Lesson {
  readonly queue: Exercise[]
  readonly log: Feedback[] = []
  readonly practice: boolean // nothing was due or new: extra practice on the weakest phrases
  private tried = new Set<Exercise>()
  private session = new Map<string, { seen: number; right: number }>()
  private model: ModelState

  constructor(model: ModelState, phrases: Phrase[], now: number) {
    this.model = model
    this.practice = !phrases.some((p) => !model.introduced.includes(p.text) || strength(model, p, now) < LESSON.dueBelow)
    this.queue = pickPhrases(model, phrases, now).map((p) => chooseExercise(model, p, now))
  }

  current(): Exercise | undefined {
    return this.queue[0]
  }

  get done() {
    return this.queue.length === 0
  }

  answer(text: string): Feedback {
    const exercise = this.queue.shift()
    if (!exercise) throw new Error('lesson is finished')
    const graded = grade(exercise.tested, text)
    bb.train(this.model.bb, exercise.type, exercise.tested, graded.correct)
    // HLR counts only the first try: a retry after a mistake must not make the word look stronger.
    const firstTry = !this.tried.has(exercise)
    this.tried.add(exercise)
    for (const { word, mark } of firstTry ? graded.marks : []) {
      const s = this.session.get(word) ?? { seen: 0, right: 0 }
      s.seen++
      if (mark !== 'missed') s.right++
      this.session.set(word, s)
    }
    if (!this.model.introduced.includes(exercise.phrase.text)) this.model.introduced.push(exercise.phrase.text)
    const requeued = !graded.correct
    if (requeued) this.queue.push(exercise)
    const fb = { exercise, graded, requeued }
    this.log.push(fb)
    return fb
  }

  /** Commits the session to HLR: one training step per practised word, then updates its history. */
  finish(now: number) {
    for (const [word, s] of this.session) {
      const mem = this.model.words[word]
      if (mem) hlr.train(this.model.hlr, word, mem, s.right / s.seen, (now - mem.last) / hlr.TIME.dayMs)
      this.model.words[word] = { seen: (mem?.seen ?? 0) + s.seen, right: (mem?.right ?? 0) + s.right, last: now }
    }
    this.session.clear()
  }
}
