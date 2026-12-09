import { createContext, useContext, useEffect, useReducer, useState, type ReactNode } from 'react'
import { sampleActivity } from './lib/activity'
import type { AnalysisState, Phrase, Settings, State, Transcript, Translation, Connection, ConnectionSource } from './types'
import { mergeAi, type AnalysisResult } from './lib/ai'
import { seedAi, seedExtras, seedPractice, seedUsage } from './lib/demo'
import { detectUsage, manualPriority, reanalyze } from './lib/analyze'
import { speakersOf } from './lib/parse'
import { DEFAULT_SETTINGS, fitToSchedule } from './lib/schedule'
import { isLearnt, newModel, nextDue, record, setClock, type ExerciseType, type Graded } from './lib/model'

// Spaced repetition is driven by learning-model/ (Duolingo's half-life regression +
// Birdbrain): each word has a half-life, right answers stretch it, misses shrink it.

type Action =
  | { type: 'addTranscript'; transcript: Transcript }
  | { type: 'removeTranscript'; id: string }
  | { type: 'setLearner'; learner: string }
  | { type: 'setCallSpeaker'; id: string; speaker: string }
  | { type: 'setStatus'; id: string; status: Phrase['status'] }
  | { type: 'addManual'; text: string; note?: string; translation?: string; examples?: { english: string; native: string }[] }
  | { type: 'review'; id: string; graded: Graded; exercise: ExerciseType; firstTry: boolean; said?: string; sentence?: number }
  | { type: 'practiceClosed' }
  | { type: 'seedPractice' }
  | { type: 'seedActivity' }
  | { type: 'seedExtras' }
  | { type: 'seedUsage' }
  | { type: 'useAiVocabulary' }
  | { type: 'addPractice'; native: string; entries: Record<string, { en: string; text: string }[]> }
  | { type: 'addTranslations'; entries: Record<string, Translation> }
  | { type: 'deletePhrase'; id: string }
  | { type: 'editPhrase'; id: string; text: string; native: string }
  | { type: 'updateSettings'; settings: Partial<Settings> }
  | { type: 'setConsent'; id: string; consent: boolean }
  | { type: 'analysisStarted' }
  | { type: 'analysisDone'; result: AnalysisResult; signature: string; skipped: AnalysisState['skipped'] }
  | { type: 'analysisFailed'; error: string; unavailable?: boolean; skipped?: AnalysisState['skipped'] }
  | { type: 'reset' }
  | { type: 'completeOnboarding'; settings: Partial<Settings>; connection?: Connection }
  | { type: 'disconnect'; source: ConnectionSource }
  | { type: 'connect'; connection: Connection }

const KEY = 'epicenter-tutor-v1'
const emptyAnalysis: AnalysisState = { status: 'idle', engine: 'rules', domains: [], rejected: [], skipped: [] }
const empty: State = { settings: DEFAULT_SETTINGS, model: newModel(), analysis: emptyAnalysis, learner: '', transcripts: [], phrases: [] }
import { SAMPLE_FILES } from './lib/samples'
export { SAMPLE_FILES }

function reducer(s: State, a: Action): State {
  const now = Date.now()
  switch (a.type) {
    case 'addTranscript': {
      const transcripts = [...s.transcripts, a.transcript]
      const learner = s.learner || guessLearner(transcripts)
      const phrases = detectUsage(s.phrases, a.transcript, learner, now)
      return { ...s, learner, transcripts, phrases: reanalyze(phrases, transcripts, learner, now, s.analysis.engine !== 'ai') }
    }
    case 'removeTranscript': {
      const transcripts = s.transcripts.filter((t) => t.id !== a.id)
      return { ...s, transcripts, phrases: reanalyze(s.phrases, transcripts, s.learner, now, s.analysis.engine !== 'ai') }
    }
    case 'setCallSpeaker': {
      // Picking the Settings speaker clears the override, so the call follows Settings again.
      const transcripts = s.transcripts.map((t) => (t.id === a.id ? { ...t, speaker: a.speaker === s.learner ? undefined : a.speaker } : t))
      return { ...s, transcripts, phrases: reanalyze(s.phrases, transcripts, s.learner, now, s.analysis.engine !== 'ai') }
    }
    case 'setLearner':
      return { ...s, learner: a.learner, phrases: reanalyze(s.phrases, s.transcripts, a.learner, now, s.analysis.engine !== 'ai') }
    case 'setStatus':
      return {
        ...s,
        phrases: s.phrases.map((p) => {
          if (p.id !== a.id) return p
          const next: Phrase = { ...p, status: a.status }
          if (a.status === 'active') Object.assign(next, { startedAt: p.startedAt ?? now, nextDue: p.nextDue ?? now })
          if (a.status === 'learnt' && p.status !== 'learnt') Object.assign(next, { learntAt: now, learntVia: 'marked', nextDue: undefined })
          return next
        }),
      }
    case 'addManual': {
      const p: Phrase = {
        id: crypto.randomUUID(),
        text: a.text.trim(),
        why: a.note?.trim() || undefined,
        source: 'manual',
        status: 'new',
        priority: manualPriority(a.text, s.transcripts),
        occurrences: [],
        createdAt: now,
        acceptedAt: now,
        stage: 0,
        attempts: [],
        usedIn: [],
        native: a.translation ? { [s.settings.native]: a.translation } : undefined,
        examples: a.examples?.length ? a.examples : undefined,
      }
      return { ...s, phrases: [...s.phrases, p] }
    }
    case 'review': {
      const target = s.phrases.find((p) => p.id === a.id)
      if (!target) return s
      setClock(s.settings)
      const model = structuredClone(s.model)
      record(model, target.text, a.exercise, a.graded, now, a.firstTry)
      const correct = a.graded.correct
      return {
        ...s,
        model,
        phrases: s.phrases.map((p) => {
          if (p.id !== a.id) return p
          const attempts = [...p.attempts, { at: now, correct, said: a.said }]
          p = { ...p, attempts, lastSentence: a.sentence ?? p.lastSentence, stage: correct ? p.stage + 1 : 0 }
          // The first answer on a new phrase starts it in spaced repetition.
          if (p.status === 'new') p = { ...p, status: 'active', startedAt: now }
          if (correct && isLearnt(model, p.text, s.settings)) return { ...p, status: 'learnt', learntAt: now, learntVia: 'drills', nextDue: undefined }
          // Due again when the weakest word's predicted recall falls to 50%.
          const due = nextDue(model, p.text)
          return { ...p, nextDue: correct ? fitToSchedule(due, s.settings) : due }
        }),
      }
    }
    case 'editPhrase':
      return {
        ...s,
        phrases: s.phrases.map((p) => {
          if (p.id !== a.id) return p
          const text = a.text.trim() || p.text
          const next: Phrase = { ...p, text, native: { ...p.native, [s.settings.native]: a.native.trim() || undefined } }
          if (text !== p.text) next.edited = { from: p.edited?.from ?? p.text }
          if (next.edited && text === next.edited.from) delete next.edited // changed back
          return next
        }),
      }
    case 'deletePhrase':
      return { ...s, phrases: s.phrases.filter((p) => p.id !== a.id) }
    case 'updateSettings':
      return { ...s, settings: { ...s.settings, ...a.settings } }
    case 'setConsent':
      return { ...s, transcripts: s.transcripts.map((t) => (t.id === a.id ? { ...t, consent: a.consent } : t)) }
    case 'analysisStarted':
      return { ...s, analysis: { ...s.analysis, status: 'running', error: undefined } }
    case 'useAiVocabulary':
      // Drop the rule-based and sample phrases (hand-added ones stay) and let Claude's analysis fill the vocabulary.
      return {
        ...s,
        phrases: s.phrases.filter((p) => p.source === 'manual'),
        aiSeedPending: true,
        extrasSeeded: true,
        usageSeeded: false,
        analysis: { ...s.analysis, status: 'idle', signature: undefined, error: undefined },
      }
    case 'analysisDone': {
      const next: State = {
        ...s,
        phrases: mergeAi(s.phrases, a.result.valid, s, now),
        analysis: {
          ...s.analysis,
          status: 'done',
          engine: 'ai',
          signature: a.signature,
          runAt: now,
          model: a.result.model,
          domains: a.result.domains,
          rejected: a.result.rejected,
          skipped: a.skipped,
          error: undefined,
        },
      }
      // First analysis after the vocabulary was rebuilt: give Claude's phrases a sample practice history.
      return s.aiSeedPending ? seedUsage({ ...seedAi(next, now), aiSeedPending: false }) : next
    }
    case 'analysisFailed':
      return { ...s, analysis: { ...s.analysis, status: a.unavailable ? 'unavailable' : 'error', error: a.error, skipped: a.skipped ?? s.analysis.skipped } }
    case 'practiceClosed':
      return { ...s, practiceClosedAt: now }
    case 'addTranslations':
      return { ...s, translations: { ...s.translations, ...a.entries } }
    case 'seedPractice':
      return seedPractice(s, now)
    case 'addPractice':
      return { ...s, phrases: s.phrases.map((p) => (a.entries[p.id]?.length ? { ...p, practice: { ...p.practice, [a.native]: a.entries[p.id] } } : p)) }
    case 'seedUsage':
      return s.usageSeeded ? s : seedUsage(s)
    case 'seedExtras':
      return s.extrasSeeded ? s : seedExtras(s, now)
    case 'seedActivity':
      return s.demoActivity ? s : { ...s, demoActivity: sampleActivity(now, s.settings.days) }
    case 'reset':
      return { ...empty, model: newModel(), settings: s.settings }
    case 'connect':
      return { ...s, connections: upsert(s.connections, a.connection) }
    case 'disconnect':
      return { ...s, connections: (s.connections ?? []).filter((c) => c.source !== a.source) }
    case 'completeOnboarding':
      return { ...s, settings: { ...s.settings, ...a.settings }, connections: a.connection ? upsert(s.connections, a.connection) : s.connections, onboardedAt: now }
  }
}

/** Add a connection, replacing an older one from the same source. */
const upsert = (list: Connection[] | undefined, c: Connection) => [...(list ?? []).filter((x) => x.source !== c.source), c]

function guessLearner(transcripts: Transcript[]) {
  // The learner is the person present in every call; ties go to whoever speaks most.
  const counts = new Map<string, { calls: number; turns: number }>()
  for (const t of transcripts) {
    for (const sp of new Set(t.lines.map((l) => l.speaker))) {
      const c = counts.get(sp) ?? { calls: 0, turns: 0 }
      c.calls++
      c.turns += t.lines.filter((l) => l.speaker === sp).length
      counts.set(sp, c)
    }
  }
  return [...counts.entries()].sort((a, b) => b[1].calls - a[1].calls || b[1].turns - a[1].turns)[0]?.[0] ?? ''
}

const Ctx = createContext<{ state: State; dispatch: (a: Action) => void; speakers: string[] } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, empty, () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '') as State
      const settings = { ...DEFAULT_SETTINGS, ...saved.settings }
      // Older saves could hold a 'day' unit; only minutes and hours exist now.
      if (!['min', 'hour'].includes(settings.unit)) settings.unit = 'hour'
      const analysis = { ...emptyAnalysis, ...saved.analysis }
      if (analysis.status === 'running') analysis.status = 'idle' // a reload interrupted it
      analysis.engine = 'rules' // AI analysis is bypassed: the built-in phrase finder always runs
      const transcripts = saved.transcripts.map((t) => (t.consent === undefined && SAMPLE_FILES.includes(t.fileName) ? { ...t, consent: true } : t))
      // Before the study list, phrases waited in To review ('suggested') and Backlog ('backlog'): both are new now.
      const phrases = saved.phrases.map((p) => ((p.status as string) === 'suggested' || (p.status as string) === 'backlog' ? { ...p, status: 'new' as const } : p))
      // One connection became a list (several note-takers can be connected).
      const old = (saved as { connection?: Connection }).connection
      const connections = saved.connections ?? (old ? [old] : undefined)
      return { ...saved, connection: undefined, connections, model: saved.model ?? newModel(), settings, analysis, transcripts, phrases } as State
    } catch {
      return empty
    }
  })
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state])
  setClock(state.settings) // idempotent: keeps the model's time scale in step with Settings
  return <Ctx.Provider value={{ state, dispatch, speakers: speakersOf(state.transcripts) }}>{children}</Ctx.Provider>
}

export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useStore outside StoreProvider')
  return c
}

/** Current time, refreshed every few seconds so due times count down on screen. */
export function useNow(ms = 5000) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}
