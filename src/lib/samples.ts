import { parseTranscript } from './parse'
import { DEMO_FILE } from './demoVocabulary'
import type { State } from '../types'

// The sample data: one bundled meeting (AI-written, so it needs no speaker consent) and five
// expressions from it with ready practice sentences (src/lib/demoVocabulary.ts). Loading it
// makes no AI call, so a crowd trying the app at once costs nothing.

export const SAMPLE_FILES = [DEMO_FILE]

let loading: Promise<void> | null = null

/** Adds the sample call and its expressions, unless they are there already. */
export function loadSampleData(state: State, dispatch: (a: never) => void): Promise<void> {
  if (loading) return loading
  if (state.transcripts.some((t) => t.sample)) return Promise.resolve()
  loading = (async () => {
    const p = parseTranscript(await (await fetch(`samples/${DEMO_FILE}`)).text(), DEMO_FILE)
    if (!p.lines.length) return
    // The learner's own name (from the questionnaire) isn't in the sample call: track its main speaker.
    const main = 'Anna Petrova'
    const speaker = state.learner && !p.lines.some((l) => l.speaker === state.learner) ? main : undefined
    const transcript = { ...p, id: crypto.randomUUID(), uploadedAt: Date.now(), consent: true, sample: true, speaker }
    dispatch({ type: 'seedDemo', transcript } as never)
  })().finally(() => {
    loading = null
  })
  return loading
}
