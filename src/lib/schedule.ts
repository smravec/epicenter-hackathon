import type { IntervalUnit, Settings } from '../types'

// Minutes by default so the demo fits an evening; switch the unit to days for real use.
export const DEFAULT_SETTINGS: Settings = {
  days: [1, 2, 3, 4, 5],
  time: '09:00',
  firstInterval: 1,
  unit: 'min',
  growth: 2.5,
  steps: 5,
  perSession: 5,
}

export const UNIT_MS: Record<IntervalUnit, number> = { min: 60_000, hour: 3_600_000, day: 86_400_000 }
export const UNIT_LABEL: Record<IntervalUnit, [string, string]> = { min: ['minute', 'minutes'], hour: ['hour', 'hours'], day: ['day', 'days'] }
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Gaps (in ms) after the 1st, 2nd, … correct answer. The last correct answer moves the phrase to Learnt, so there are steps − 1 gaps. */
export function gaps(s: Settings): number[] {
  return Array.from({ length: Math.max(0, s.steps - 1) }, (_, i) => s.firstInterval * s.growth ** i * UNIT_MS[s.unit])
}

export function formatGap(ms: number): string {
  const min = ms / 60_000
  if (min < 60) return `${+min.toFixed(1)} min`
  if (min < 60 * 24) return `${+(min / 60).toFixed(1)} h`
  return `${+(min / 1440).toFixed(1)} d`
}

function atTime(d: Date, time: string) {
  const [h, m] = time.split(':').map(Number)
  const x = new Date(d)
  x.setHours(h || 0, m || 0, 0, 0)
  return x
}

/**
 * Move a due time onto the study schedule: due dates that fall on a day off
 * shift to the next study day at session time. With day-long gaps the time of
 * day also snaps to the session time.
 */
export function fitToSchedule(ts: number, s: Settings): number {
  if (s.days.length === 0) return ts
  let d = new Date(ts)
  if (s.unit === 'day') d = atTime(d, s.time)
  for (let i = 0; i < 8; i++) {
    if (s.days.includes(d.getDay())) return i === 0 ? d.getTime() : atTime(d, s.time).getTime()
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
  }
  return ts
}

/** Start of the next scheduled session at or after now, or null when no study days are set. */
export function nextSession(now: number, s: Settings): Date | null {
  if (s.days.length === 0) return null
  const today = new Date(now)
  for (let i = 0; i < 8; i++) {
    const d = atTime(new Date(today.getFullYear(), today.getMonth(), today.getDate() + i), s.time)
    if (s.days.includes(d.getDay()) && d.getTime() >= now) return d
  }
  return null
}

export function isStudyDay(now: number, s: Settings) {
  return s.days.includes(new Date(now).getDay())
}
