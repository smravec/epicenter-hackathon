// Birdbrain v1 (Duolingo, 2020): a logistic regression inspired by item response
// theory. It predicts whether you will get an exercise right:
//
//   P(correct) = σ(ability − difficulty)
//   difficulty = sum of the difficulties of the exercise's parts
//                (its type, and each word in it)
//
// After every answer it takes one SGD step on log loss, which Duolingo calls
// "a generalization of the Elo rating system": you go up when you beat an
// exercise you were expected to fail, and the exercise gets easier.

export type ExerciseType = 'repeat' | 'gap' | 'recall'

export const BB_PARAMS = { lrate: 0.3 }

/** Starting difficulty per exercise type: seeing the phrase is easiest, producing it from a hint hardest. */
export const TYPE_PRIOR: Record<ExerciseType, number> = { repeat: -2, gap: -0.5, recall: 1 }

export interface BirdbrainState {
  ability: number
  difficulty: Record<string, number> // "t:<type>" and "w:<word>"
}

export function newBirdbrain(): BirdbrainState {
  const difficulty: Record<string, number> = {}
  for (const [t, d] of Object.entries(TYPE_PRIOR)) difficulty[`t:${t}`] = d
  return { ability: 0, difficulty }
}

const parts = (type: ExerciseType, words: string[]) => [`t:${type}`, ...words.map((w) => `w:${w}`)]

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z))

/** Predicted chance of answering an exercise of `type` on `words` correctly. */
export function pCorrect(s: BirdbrainState, type: ExerciseType, words: string[]): number {
  const d = parts(type, words).reduce((sum, k) => sum + (s.difficulty[k] ?? 0), 0)
  return sigmoid(s.ability - d)
}

/** One SGD step on log loss after an answer. Mutates `s`; returns the prediction made before it. */
export function train(s: BirdbrainState, type: ExerciseType, words: string[], correct: boolean): number {
  const p = pCorrect(s, type, words)
  const err = (correct ? 1 : 0) - p
  s.ability += BB_PARAMS.lrate * err
  for (const k of parts(type, words)) s.difficulty[k] = (s.difficulty[k] ?? 0) - BB_PARAMS.lrate * err
  return p
}
