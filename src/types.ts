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
  learntVia?: 'call' | 'drills'
  stage: number
  nextDue?: number
  attempts: Attempt[]
  usedIn: { transcriptId: string; time: string; quote: string }[]
}

export type IntervalUnit = 'min' | 'hour' | 'day'

export interface Settings {
  days: number[] // study days, 0 = Sunday … 6 = Saturday
  time: string // session start, "HH:MM"
  firstInterval: number // gap after the first correct answer
  unit: IntervalUnit
  growth: number // each next gap = previous gap × growth
  steps: number // correct answers in a row needed to learn a phrase
  perSession: number // phrases per repetition session
}

export interface State {
  settings: Settings
  learner: string
  transcripts: Transcript[]
  phrases: Phrase[]
}
