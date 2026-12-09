import type { IntervalUnit, Settings } from '../types'

// Minutes by default so the demo fits an evening; switch the unit to hours for real use.
export const DEFAULT_SETTINGS: Settings = {
  native: 'fi',
  target: 'en',
  paused: false,
  days: [1, 2, 3, 4, 5],
  time: '09:00',
  endTime: '18:00',
  popupEvery: 30,
  popupUnit: 'min',
  firstInterval: 1,
  unit: 'min',
  growth: 2.5,
  steps: 5,
  perSession: 5,
}

export const UNIT_MS: Record<IntervalUnit, number> = { min: 60_000, hour: 3_600_000 }
export const UNIT_LABEL: Record<IntervalUnit, [string, string]> = { min: ['minute', 'minutes'], hour: ['hour', 'hours'] }
export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** Gaps (in ms) after the 1st, 2nd, … correct answer. The last correct answer moves the phrase to Learnt, so there are steps − 1 gaps. */
export function gaps(s: Settings): number[] {
  return Array.from({ length: Math.max(0, s.steps - 1) }, (_, i) => s.firstInterval * s.growth ** i * UNIT_MS[s.unit])
}

export function formatGap(ms: number): string {
  const min = ms / 60_000
  if (min < 60) return `${+min.toFixed(1)} min`
  return `${+(min / 60).toFixed(1)} h`
}

function atTime(d: Date, time: string) {
  const [h, m] = time.split(':').map(Number)
  const x = new Date(d)
  x.setHours(h || 0, m || 0, 0, 0)
  return x
}

/**
 * Move a due time onto the study schedule: due dates that fall on a day off
 * shift to the next study day at session time.
 */
export function fitToSchedule(ts: number, s: Settings): number {
  if (s.days.length === 0) return ts
  let d = new Date(ts)
  for (let i = 0; i < 8; i++) {
    if (s.days.includes(d.getDay())) return i === 0 ? d.getTime() : atTime(d, s.time).getTime()
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
  }
  return ts
}

const dayStart = (ts: number) => {
  const d = new Date(ts)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Today's study window [start, end) in ms, or null when today is not a study day. No study days set means every day. */
export function windowOn(ts: number, s: Settings): [number, number] | null {
  const d = dayStart(ts)
  if (s.days.length > 0 && !s.days.includes(d.getDay())) return null
  const start = atTime(d, s.time).getTime()
  let end = atTime(d, s.endTime).getTime()
  if (end <= start) end = start + 24 * 3_600_000 - 1 // end not after start: the window runs to the same time tomorrow
  return [start, end]
}

export const popupGap = (s: Settings) => Math.max(1, s.popupEvery) * UNIT_MS[s.popupUnit]

/** When the practice pop-up may open next: the first moment inside a study window, at least one pop-up interval after the last close. */
export function nextPopup(now: number, s: Settings, closedAt = 0): number | null {
  const earliest = Math.max(now, closedAt + popupGap(s))
  for (let i = -1; i < 8; i++) {
    const base = dayStart(now)
    const w = windowOn(new Date(base.getFullYear(), base.getMonth(), base.getDate() + i).getTime(), s)
    if (!w) continue
    const t = Math.max(w[0], earliest)
    if (t < w[1]) return t
  }
  return null
}

export function isStudyDay(now: number, s: Settings) {
  return s.days.includes(new Date(now).getDay())
}
