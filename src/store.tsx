import { createContext, useContext, useEffect, useReducer, useState, type ReactNode } from 'react'
import type { Phrase, State, Transcript } from './types'
import { detectUsage, manualPriority, reanalyze } from './lib/analyze'
import { speakersOf } from './lib/parse'

// Spaced repetition shrunk to minutes for the demo: after each correct answer
// the gap grows; GOAL correct answers in a row moves the phrase to Learnt.
export const INTERVALS_MIN = [1, 3, 8, 20]
export const GOAL = INTERVALS_MIN.length + 1
const MIN = 60_000

type Action =
  | { type: 'addTranscript'; transcript: Transcript }
  | { type: 'removeTranscript'; id: string }
  | { type: 'setLearner'; learner: string }
  | { type: 'setStatus'; id: string; status: Phrase['status'] }
  | { type: 'addManual'; text: string; note: string }
  | { type: 'review'; id: string; correct: boolean }
  | { type: 'deletePhrase'; id: string }
  | { type: 'reset' }

const KEY = 'epicenter-tutor-v1'
const empty: State = { learner: '', transcripts: [], phrases: [] }

function reducer(s: State, a: Action): State {
  const now = Date.now()
  switch (a.type) {
    case 'addTranscript': {
      const transcripts = [...s.transcripts, a.transcript]
      const learner = s.learner || guessLearner(transcripts)
      const phrases = detectUsage(s.phrases, a.transcript, learner, now)
      return { learner, transcripts, phrases: reanalyze(phrases, transcripts, learner, now) }
    }
    case 'removeTranscript': {
      const transcripts = s.transcripts.filter((t) => t.id !== a.id)
      return { ...s, transcripts, phrases: reanalyze(s.phrases, transcripts, s.learner, now) }
    }
    case 'setLearner':
      return { ...s, learner: a.learner, phrases: reanalyze(s.phrases, s.transcripts, a.learner, now) }
    case 'setStatus':
      return {
        ...s,
        phrases: s.phrases.map((p) => {
          if (p.id !== a.id) return p
          const next: Phrase = { ...p, status: a.status }
          if (a.status === 'backlog' && !p.acceptedAt) next.acceptedAt = now
          if (a.status === 'active') Object.assign(next, { startedAt: p.startedAt ?? now, nextDue: p.nextDue ?? now })
          return next
        }),
      }
    case 'addManual': {
      const p: Phrase = {
        id: crypto.randomUUID(),
        text: a.text.trim(),
        why: a.note.trim() || undefined,
        source: 'manual',
        status: 'backlog',
        priority: manualPriority(a.text, s.transcripts),
        occurrences: [],
        createdAt: now,
        acceptedAt: now,
        stage: 0,
        attempts: [],
        usedIn: [],
      }
      return { ...s, phrases: [...s.phrases, p] }
    }
    case 'review':
      return {
        ...s,
        phrases: s.phrases.map((p) => {
          if (p.id !== a.id) return p
          const attempts = [...p.attempts, { at: now, correct: a.correct }]
          if (!a.correct) return { ...p, attempts, stage: Math.max(0, p.stage - 1), nextDue: now + MIN }
          const stage = p.stage + 1
          if (stage >= GOAL) return { ...p, attempts, stage, status: 'learnt', learntAt: now, learntVia: 'drills', nextDue: undefined }
          return { ...p, attempts, stage, nextDue: now + INTERVALS_MIN[stage - 1] * MIN }
        }),
      }
    case 'deletePhrase':
      return { ...s, phrases: s.phrases.filter((p) => p.id !== a.id) }
    case 'reset':
      return empty
  }
}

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
      return JSON.parse(localStorage.getItem(KEY) ?? '') as State
    } catch {
      return empty
    }
  })
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state])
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
