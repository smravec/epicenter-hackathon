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
  consent?: boolean // the speaker agreed to their call being analyzed; only consented calls go to the AI
  speaker?: string // whose speech to analyze in this call; unset = the speaker from Settings
  lines: Line[]
}

// new: in the study list, not practised yet · active: in spaced repetition
// learnt: archived · rejected: removed from study (the finder won't suggest it again)
export type PhraseStatus = 'new' | 'active' | 'learnt' | 'rejected'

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

/** Details the AI analysis returns for a suggestion (see shared/analysis-contract.ts). */
export interface AiDetails {
  sense: string
  originalExpression: string
  originalSentence: string
  improvedSentence: string
  improvementType: string
  explanation: string
  nativeMeaning: string
  scores: { domain: number; frequency: number; improvement: number } // 0–10 each
  rationales: { domain: string; frequency: string; improvement: string }
  observed: number
  confidence: 'high' | 'medium'
  priority: number // 4D + 3.5F + 2.5W, unrounded
}

export interface Phrase {
  id: string
  text: string
  ruleId?: string
  why?: string
  source: 'auto' | 'manual' | 'ai'
  ai?: AiDetails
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
  edited?: { from: string } // the English phrase was changed by hand (from = the found wording)
  native?: Partial<Record<NativeLanguage, string>> // the phrase in the mother tongue, set by hand
  examples?: { english: string; native: string }[] // examples of use, from the lookup when added by hand
  /** Practice sentences in the learner's own voice, per mother tongue: `en` and `text` each wrap the phrase in {braces}. */
  practice?: Partial<Record<NativeLanguage, { en: string; text: string }[]>>
}

export type IntervalUnit = 'min' | 'hour'
/** ISO 639-1 code, e.g. 'fi'. Any language from src/lib/languages.ts. */
export type NativeLanguage = string

export interface Settings {
  native: NativeLanguage // mother tongue: practice sentences are shown in it
  target: string // language being learnt (ISO 639-1): answers are spoken in it
  paused: boolean // paused: the schedule no longer opens the practice pop-up
  days: number[] // study days, 0 = Sunday … 6 = Saturday
  time: string // study schedule start on study days, "HH:MM"
  endTime: string // study schedule end, "HH:MM"
  popupEvery: number // the practice pop-up comes back this often within the schedule
  popupUnit: IntervalUnit
  firstInterval: number // gap after the first correct answer
  unit: IntervalUnit
  growth: number // each next gap = previous gap × growth (fixed, not shown in settings)
  steps: number // correct answers in a row needed to learn a phrase
  perSession: number // phrases per repetition session
}

export interface AnalysisState {
  status: 'idle' | 'running' | 'done' | 'error' | 'unavailable'
  engine: 'rules' | 'ai' // ai once an AI analysis has succeeded; rule suggestions stop then
  signature?: string // inputs of the last successful run, so it doesn't repeat
  runAt?: number
  model?: string
  domains: string[]
  error?: string
  rejected: { phrase: string; reason: string }[]
  skipped: { title: string; reason: string }[]
}

export interface State {
  analysis: AnalysisState
  settings: Settings
  practiceClosedAt?: number // when the practice pop-up was last closed; the schedule re-opens it only for newly due phrases
  model: ModelState // Duolingo-style memory model (HLR per word + Birdbrain), see learning-model/
  learner: string
  transcripts: Transcript[]
  phrases: Phrase[]
  /** Mother-tongue translations of improved sentences, keyed by translationKey() in src/lib/improvements.ts. */
  translations?: Record<string, Translation>
  /** When the learner finished the questionnaire behind Try it. */
  onboardedAt?: number
  /** Sample answers per past day (YYYY-MM-DD), set with the sample data so the activity calendar isn't empty. */
  demoActivity?: Record<string, number>
  /** The extra sample expressions (src/lib/extraSamples.ts) were added. */
  extrasSeeded?: boolean
  /** Sample uses in meetings were added to some phrases (seedUsage in src/lib/demo.ts). */
  usageSeeded?: boolean
  /** The vocabulary is being rebuilt from Claude's meeting analysis: the next analysis gives its phrases a sample history. */
  aiSeedPending?: boolean
  /** Where meetings come from: Google Calendar, note-takers, an API key. Demo only: no real sign-in happens yet. */
  connections?: Connection[]
}

export type ConnectionSource = 'google' | 'readai' | 'fireflies' | 'granola' | 'otter' | 'api'

export interface Connection {
  source: ConnectionSource
  connectedAt: number
  demo: true
  /** For an API connection: the tool the learner named, and its key. */
  tool?: string
  key?: string
}

export interface Translation {
  text: string // the sentence, with each phrase's rendering in {braces}
  phrases: Record<string, string> // English phrase → the phrase alone in the mother tongue
}
