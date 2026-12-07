import type { ModelState } from './lib/model'

export interface Line {
  speaker: string
  time: string
  text: string
}

export interface Transcript {
  id: string
  title: string
  date: string
  fileName: string
  uploadedAt: number
  lines: Line[]
}

export type PhraseStatus = 'suggested' | 'rejected' | 'backlog' | 'active' | 'learnt'

export interface Occurrence {
  transcriptId: string
  time: string
  quote: string
  weak: string
}

export interface Priority {
  domainFit: number // 0..1: how well the phrase fits the topics of all uploaded calls
  frequency: number // 0..1: how often the learner could have used it
  weakness: number // 0..1: how weak the wording actually used was
  score: number // 0..100
}

export interface Attempt {
  at: number
  correct: boolean
  said?: string // what speech-to-text heard (or what was typed)
}

export interface Phrase {
  id: string
  text: string
  ruleId?: string
  why?: string
  source: 'auto' | 'manual'
  status: PhraseStatus
  priority: Priority
  occurrences: Occurrence[]
  createdAt: number
  acceptedAt?: number
  startedAt?: number
  learntAt?: number
  learntVia?: 'call' | 'drills' | 'marked'
  lastSentence?: number // index of the last practice sentence, so the next one differs
  stage: number
  nextDue?: number
  attempts: Attempt[]
  usedIn: { transcriptId: string; time: string; quote: string }[]
}

export type IntervalUnit = 'min' | 'hour'
export type NativeLanguage = 'fi' | 'ru'

export interface Settings {
  native: NativeLanguage // mother tongue: practice sentences are shown in it
  target: 'en' // language being learnt: answers are spoken in it
  paused: boolean // paused: the schedule no longer opens the practice pop-up
  days: number[] // study days, 0 = Sunday … 6 = Saturday
  time: string // session start, "HH:MM"
  firstInterval: number // gap after the first correct answer
  unit: IntervalUnit
  growth: number // each next gap = previous gap × growth (fixed, not shown in settings)
  steps: number // correct answers in a row needed to learn a phrase
  perSession: number // phrases per repetition session
}

export interface State {
  settings: Settings
  practiceClosedAt?: number // when the practice pop-up was last closed; the schedule re-opens it only for newly due phrases
  model: ModelState // Duolingo-style memory model (HLR per word + Birdbrain), see learning-model/
  learner: string
  transcripts: Transcript[]
  phrases: Phrase[]
}
