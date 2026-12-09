import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useStore } from './store'
import { AnalysisUnavailable, buildInput, isAnalysisConfigured, runAnalysis } from './lib/ai'

interface Ctx {
  configured: boolean | null // null while checking
  run: () => void
}
const AnalysisCtx = createContext<Ctx | null>(null)

export function useAnalysis() {
  const c = useContext(AnalysisCtx)
  if (!c) throw new Error('useAnalysis outside AnalysisProvider')
  return c
}

/**
 * Runs the AI transcript analysis whenever the set of consented calls, the
 * speakers to track or the languages change (debounced), and on demand. Without a
 * configured API key the app keeps the rule-based finder.
 */
export function AnalysisProvider({ children }: { children: ReactNode }) {
  const { state, dispatch } = useStore()
  const [configured, setConfigured] = useState<boolean | null>(null)
  const attempted = useRef<string | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    isAnalysisConfigured().then(setConfigured)
  }, [])

  const run = useCallback(async () => {
    const s = stateRef.current
    let built
    try {
      built = buildInput(s)
    } catch (e) {
      dispatch({ type: 'analysisFailed', error: e instanceof Error ? e.message : String(e) })
      return
    }
    attempted.current = built.signature
    if (!built.input) {
      dispatch({ type: 'analysisFailed', error: 'No consented calls with a speaker to analyze.', skipped: built.skipped })
      return
    }
    dispatch({ type: 'analysisStarted' })
    try {
      const result = await runAnalysis(built.input)
      dispatch({ type: 'analysisDone', result, signature: built.signature, skipped: built.skipped })
    } catch (e) {
      const unavailable = e instanceof AnalysisUnavailable
      if (unavailable) setConfigured(false)
      dispatch({ type: 'analysisFailed', error: e instanceof Error ? e.message : String(e), unavailable, skipped: built.skipped })
    }
  }, [dispatch])

  const signature = useMemo(
    () => {
      try {
        return buildInput(state).signature
      } catch {
        return ''
      }
    },
    // Only the inputs that change what the model sees; phrase decisions don't trigger a re-run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.transcripts, state.learner, state.settings.native, state.settings.target],
  )

  useEffect(() => {
    if (!configured || !state.transcripts.length) return
    if (state.analysis.status === 'running') return
    if (state.aiSeedPending) {
      // Rebuilding the vocabulary: run even if these calls were analysed before, but don't loop on a failure.
      if (state.analysis.status === 'error' && signature === attempted.current) return
    } else if (signature === state.analysis.signature || signature === attempted.current) return
    const t = setTimeout(run, 1200) // let several uploads land first
    return () => clearTimeout(t)
  }, [configured, signature, state.analysis.status, state.analysis.signature, state.aiSeedPending, state.transcripts.length, run])

  return <AnalysisCtx.Provider value={{ configured, run }}>{children}</AnalysisCtx.Provider>
}
