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

export interface State {
  learner: string
  transcripts: Transcript[]
  phrases: Phrase[]
}
