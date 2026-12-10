// Asks Claude for practice sentences in the learner's own voice for every studied phrase
// that has none yet in the current mother tongue. Runs in the background when the server
// has an Anthropic key; only consented calls' turns are sent. The practice card also calls
// fetchPractice for a phrase that still has none, so it never shows a generic prompt.
import { useEffect, useRef } from 'react'
import { useStore } from './store'
import { isAnalysisConfigured } from './lib/ai'
import { trackedSpeaker } from './lib/parse'
import { NATIVE_LANGUAGES } from './lib/sentences'
import type { PracticeInput, PracticeOutput } from '../shared/practice-contract'
import type { Phrase, State } from './types'
import { isDemoPhrase } from './lib/demoVocabulary'

const BATCH = 8
const TRIES = 3

// The sample expressions are asked about with the sample call's lines only, so every learner
// with the same mother tongue sends the same request and the server answers it from its cache.
function speakerLines(s: State, demo = false): string[] {
  const lines: string[] = []
  for (const t of s.transcripts) {
    if (!t.consent || Boolean(t.sample) !== demo) continue
    const who = trackedSpeaker(t, s.learner)
    if (!who) continue
    for (const l of t.lines) if (l.speaker === who && l.text.trim().split(/\s+/).length >= 4) lines.push(l.text.trim())
  }
  return lines.slice(-120)
}

export type PracticeEntries = Record<string, { en: string; text: string }[]>

/** Practice sentences for these phrases in the current mother tongue, or null if the request failed. */
export async function fetchPractice(s: State, phrases: Phrase[]): Promise<PracticeEntries | null> {
  const native = s.settings.native
  const body: PracticeInput = {
    native_language: NATIVE_LANGUAGES[native] ?? native,
    speaker_lines: speakerLines(s, phrases.every(isDemoPhrase)),
    phrases: phrases.slice(0, BATCH).map((p) => ({ id: p.id, phrase: p.text, meaning: p.ai?.sense ?? p.why })),
  }
  try {
    const r = await fetch('api/practice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!r.ok) return null
    const json = (await r.json()) as PracticeOutput
    const entries: PracticeEntries = {}
    for (const it of json.items ?? []) {
      const ok = it.sentences.filter((x) => /\{.+?\}/.test(x.english) && /\{.+?\}/.test(x.native)).map((x) => ({ en: x.english, text: x.native }))
      if (ok.length) entries[it.id] = ok
    }
    return entries
  } catch {
    return null
  }
}

export function PracticeSentences() {
  const { state, dispatch } = useStore()
  const tries = useRef(new Map<string, number>())
  const busy = useRef(false)
  const configured = useRef<boolean | null>(null)
  const native = state.settings.native
  const stateRef = useRef(state)
  stateRef.current = state

  const missing = state.phrases.filter((p) => p.status !== 'rejected' && !p.practice?.[native]?.length && (tries.current.get(`${native}|${p.id}`) ?? 0) < TRIES)
  // Try counts are part of the key, so a failed batch runs again after its dispatch.
  const sig = `${native}|${missing.map((p) => `${p.id}:${tries.current.get(`${native}|${p.id}`) ?? 0}`).join(',')}`

  useEffect(() => {
    if (!missing.length || busy.current || !state.transcripts.length || state.analysis.status === 'running') return
    let cancelled = false
    const t = setTimeout(async () => {
      configured.current ??= await isAnalysisConfigured()
      if (!configured.current || cancelled || busy.current) return
      busy.current = true
      // Sample expressions go in a batch of their own (see speakerLines).
      const demo = missing.filter(isDemoPhrase)
      const batch = (demo.length ? demo : missing).slice(0, BATCH)
      batch.forEach((p) => tries.current.set(`${native}|${p.id}`, (tries.current.get(`${native}|${p.id}`) ?? 0) + 1))
      const entries = await fetchPractice(stateRef.current, batch)
      busy.current = false
      // A failed batch is retried (up to TRIES times) on the next pass; dispatching always re-runs this effect.
      dispatch({ type: 'addPractice', native, entries: entries ?? {} })
    }, 1500)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, state.transcripts.length, state.analysis.status])

  return null
}
