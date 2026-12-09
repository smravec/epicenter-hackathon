import { parseTranscript } from './parse'
import { isAnalysisConfigured } from './ai'
import type { State } from '../types'

// The bundled demo meetings (AI-written, so they need no speaker consent) and a
// loader that fills the dashboard with them plus a simulated practice history.

export const SAMPLE_FILES = [
  'call-1-weekly-sync.txt', 'call-2-risk-review.txt', 'call-3-go-no-go.txt', 'call-4-onboarding-funnel.txt',
  'call-5-support-sync.txt', 'call-6-provider-latency.txt', 'call-7-pricing.txt', 'call-8-retro.txt',
  'call-9-legal.txt', 'call-10-launch-prep.txt', 'call-11-launch-day.txt', 'call-12-post-launch.txt',
]

/** The speaker present in every sample call: the "you" of the demo. */
function mainSpeaker(lines: { speaker: string }[][]) {
  const counts = new Map<string, number>()
  for (const call of lines) for (const sp of new Set(call.map((l) => l.speaker))) counts.set(sp, (counts.get(sp) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}

let loading: Promise<void> | null = null

/**
 * Loads every sample call that isn't there yet, then gives the top phrases a practice history.
 * When the learner's own name (from the questionnaire) isn't in the demo calls, each sample call
 * tracks the demo's main speaker instead, so the sample data still has phrases to show.
 */
export function loadSampleData(state: State, dispatch: (a: never) => void): Promise<void> {
  if (loading) return loading
  const have = new Set(state.transcripts.map((t) => t.fileName))
  loading = (async () => {
    const files = SAMPLE_FILES.filter((f) => !have.has(f))
    const parsed = await Promise.all(files.map(async (f) => parseTranscript(await (await fetch(`samples/${f}`)).text(), f)))
    const main = mainSpeaker(parsed.map((p) => p.lines))
    const override = state.learner && !parsed.some((p) => p.lines.some((l) => l.speaker === state.learner)) ? main : undefined
    for (const p of parsed) {
      if (!p.lines.length) continue
      const transcript = { ...p, id: crypto.randomUUID(), uploadedAt: Date.now(), consent: true, speaker: override }
      dispatch({ type: 'addTranscript', transcript } as never)
    }
    // With an Anthropic key the vocabulary comes from Claude reading the calls; otherwise from the rule-based finder plus sample phrases.
    if (await isAnalysisConfigured()) {
      dispatch({ type: 'useAiVocabulary' } as never)
      return
    }
    dispatch({ type: 'seedPractice' } as never)
    dispatch({ type: 'seedExtras' } as never)
    dispatch({ type: 'seedUsage' } as never)
  })().finally(() => {
    loading = null
  })
  return loading
}
