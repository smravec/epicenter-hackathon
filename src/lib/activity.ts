import { DEMO_SAID } from './demo'
import type { State } from '../types'

// Study activity per day: how many practice answers were given, for the dashboard calendar.

export const dayKey = (ts: number) => {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Answers per day: real practice, plus the sample history of past days when the dashboard holds sample data. */
export function activityByDay(state: State): Map<string, number> {
  const out = new Map<string, number>(Object.entries(state.demoActivity ?? {}))
  for (const p of state.phrases)
    for (const a of p.attempts) {
      if (a.said === DEMO_SAID) continue // the simulated history is compressed into minutes; demoActivity spreads it over days
      const k = dayKey(a.at)
      out.set(k, (out.get(k) ?? 0) + 1)
    }
  return out
}

/** Sample activity for the past five weeks: most study days practised, a few skipped, busier mid-week. */
export function sampleActivity(now: number, studyDays: number[]): Record<string, number> {
  const out: Record<string, number> = {}
  const today = new Date(now)
  for (let i = 1; i <= 35; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
    const study = studyDays.length === 0 || studyDays.includes(d.getDay())
    const seed = (d.getDate() * 37 + d.getMonth() * 11 + i * 7) % 17 // deterministic "random"
    if (!study ? seed > 2 : seed < 3) continue // days off mostly empty, a few study days missed
    out[dayKey(d.getTime())] = study ? 3 + ((seed * 5) % 14) : 2 + (seed % 3)
  }
  return out
}
