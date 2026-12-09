// Asks Claude for practice sentences in the learner's own voice for every studied phrase
// that has none yet in the current mother tongue. Runs in the background when the server
// has an Anthropic key; only consented calls' turns are sent.
import { useEffect, useRef } from 'react'
import { useStore } from './store'
import { isAnalysisConfigured } from './lib/ai'
import { trackedSpeaker } from './lib/parse'
import { NATIVE_LANGUAGES } from './lib/sentences'
import type { PracticeInput, PracticeOutput } from '../shared/practice-contract'
import type { State } from './types'

const BATCH = 8

function speakerLines(s: State): string[] {
  const lines: string[] = []
  for (const t of s.transcripts) {
    if (!t.consent) continue
    const who = trackedSpeaker(t, s.learner)
    if (!who) continue
    for (const l of t.lines) if (l.speaker === who && l.text.trim().split(/\s+/).length >= 4) lines.push(l.text.trim())
  }
  return lines.slice(-120)
}

export function PracticeSentences() {
  const { state, dispatch } = useStore()
  const asked = useRef(new Set<string>())
  const busy = useRef(false)
  const configured = useRef<boolean | null>(null)
  const native = state.settings.native

  const missing = state.phrases.filter((p) => p.status !== 'rejected' && !p.practice?.[native]?.length && !asked.current.has(`${native}|${p.id}`))
  const sig = `${native}|${missing.map((p) => p.id).join(',')}`

  useEffect(() => {
    if (!missing.length || busy.current || !state.transcripts.length) return
    let cancelled = false
    const run = async () => {
      configured.current ??= await isAnalysisConfigured()
      if (!configured.current || cancelled) return
      busy.current = true
      const batch = missing.slice(0, BATCH)
      batch.forEach((p) => asked.current.add(`${native}|${p.id}`))
      try {
        const body: PracticeInput = {
          native_language: NATIVE_LANGUAGES[native] ?? native,
          speaker_lines: speakerLines(state),
          phrases: batch.map((p) => ({ id: p.id, phrase: p.text, meaning: p.ai?.sense ?? p.why })),
        }
        const r = await fetch('api/practice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        if (!r.ok) return
        const json = (await r.json()) as PracticeOutput
        const entries: Record<string, { en: string; text: string }[]> = {}
        for (const it of json.items ?? []) {
          const ok = it.sentences.filter((x) => /\{.+?\}/.test(x.english) && /\{.+?\}/.test(x.native)).map((x) => ({ en: x.english, text: x.native }))
          if (ok.length) entries[it.id] = ok
        }
        if (Object.keys(entries).length) dispatch({ type: 'addPractice', native, entries })
      } catch {
        // Leave these phrases on their fallback prompt; they are retried on the next visit.
      } finally {
        busy.current = false
      }
    }
    const t = setTimeout(run, 1500)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, state.transcripts.length])

  return null
}
