// Half-Life Regression (Settles & Meeder, ACL 2016), the model Duolingo uses to
// decide when a word comes back. Ported from the paper's reference code
// (github.com/duolingo/halflife-regression, experiment.py).
//
//   recall    p = 2^(-Δ/h)          Δ = days since the word was last practised
//   half-life h = 2^(θ·x)           x = features of your history with the word
//
// Time is in days, as in the paper.

export const LN2 = Math.LN2
export const MIN_HALF_LIFE = 15 / (24 * 60) // 15 minutes
export const MAX_HALF_LIFE = 274 // 9 months

/** Length of one model "day" in ms. Apps can shrink it (e.g. to a minute) to demo the schedule quickly. */
export const TIME = { dayMs: 86_400_000 }

/** Hyperparameters from the paper's code (learning rate, h-term weight, L2 weight, prior sigma). */
export const HLR_PARAMS = { lrate: 0.001, hlwt: 0.01, l2wt: 0.1, sigma: 1 }

/**
 * Starting weights for the shared features, used until the model has learned
 * better ones. Hand-set so a new word starts at h = 1 day, each right answer
 * stretches it (≈2.4 d after one, ≈13 d after four) and each mistake shrinks it.
 * L2 pulls weights back toward these values (a Gaussian prior), not toward zero.
 */
export const PRIOR: Record<string, number> = { bias: -1.5, right: 3, wrong: -1.5 }

export interface HlrState {
  weights: Record<string, number> // θ; word features are "w:<word>"
  fcounts: Record<string, number> // updates seen per feature (per-feature learning rate)
}

/** The learner's history with one word. Counts are over all past sessions. */
export interface WordMemory {
  seen: number
  right: number
  last: number // ms timestamp of the last session that practised it
}

export type Feature = [name: string, value: number]

export const pclip = (p: number) => Math.min(Math.max(p, 0.0001), 0.9999)
export const hclip = (h: number) => Math.min(Math.max(h, MIN_HALF_LIFE), MAX_HALF_LIFE)

export function newHlr(): HlrState {
  return { weights: { ...PRIOR }, fcounts: {} }
}

/** Paper's feature set: bias, √(1+right), √(1+wrong), plus a one-hot indicator for the word itself. */
export function features(word: string, mem: WordMemory | undefined): Feature[] {
  const right = mem?.right ?? 0
  const wrong = (mem?.seen ?? 0) - right
  return [
    ['bias', 1],
    ['right', Math.sqrt(1 + right)],
    ['wrong', Math.sqrt(1 + wrong)],
    [`w:${word}`, 1],
  ]
}

const weight = (s: HlrState, k: string) => s.weights[k] ?? PRIOR[k] ?? 0

/** Predicted half-life in days. */
export function halfLife(s: HlrState, word: string, mem: WordMemory | undefined): number {
  const dp = features(word, mem).reduce((sum, [k, x]) => sum + weight(s, k) * x, 0)
  return hclip(2 ** dp)
}

/** Predicted probability of recalling the word right now. Unseen words have p = 0. */
export function recall(s: HlrState, word: string, mem: WordMemory | undefined, now: number): number {
  if (!mem) return 0
  const days = (now - mem.last) / TIME.dayMs
  return pclip(2 ** (-days / halfLife(s, word, mem)))
}

/**
 * One SGD step for one practice session of one word, exactly as in the paper's
 * train_update: squared loss on p, plus hlwt × squared loss on h, plus L2.
 * `pObs` is the share of right answers for the word in this session; `days` the
 * gap since the previous session. Mutates `s`.
 */
export function train(s: HlrState, word: string, mem: WordMemory, pObs: number, days: number) {
  const { lrate, hlwt, l2wt, sigma } = HLR_PARAMS
  const pTarget = pclip(pObs)
  const hTarget = hclip(-days / Math.log2(pTarget))
  const fv = features(word, mem)
  const h = hclip(2 ** fv.reduce((sum, [k, x]) => sum + weight(s, k) * x, 0))
  const p = pclip(2 ** (-days / h))
  const dlpDw = 2 * (p - pTarget) * LN2 ** 2 * p * (days / h)
  const dlhDw = 2 * (h - hTarget) * LN2 * h
  for (const [k, x] of fv) {
    const n = s.fcounts[k] ?? 0
    const rate = (1 / (1 + pTarget)) * (lrate / Math.sqrt(1 + n))
    let w = weight(s, k)
    w -= rate * dlpDw * x
    w -= rate * hlwt * dlhDw * x
    w -= (rate * l2wt * (w - (PRIOR[k] ?? 0))) / sigma ** 2
    s.weights[k] = w
    s.fcounts[k] = n + 1
  }
}
