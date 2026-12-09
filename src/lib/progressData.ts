// Progress page data: a year of daily sample history, folded into buckets for the
// chosen period. The last five weeks of answers match the Home practice calendar.
import { activityByDay, dayKey } from './activity'
import type { State } from '../types'

export type Period = 'week' | 'month' | 'quarter' | 'year'
export const PERIODS: { id: Period; label: string; days: number }[] = [
  { id: 'week', label: 'Week', days: 7 },
  { id: 'month', label: 'Month', days: 30 },
  { id: 'quarter', label: 'Quarter', days: 91 },
  { id: 'year', label: 'Year', days: 365 },
]

export interface Day {
  date: Date
  answers: number
  right: number
  minutes: number
  learnt: number // expressions practised until they stuck
  used: number // expressions first heard in a real meeting
  meetings: number
  weakSpots: number // weaker wordings Memo noticed in those meetings
}

// Deterministic "random" per day, so the charts look the same on every visit.
function rand(seed: number) {
  let t = (seed + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** 730 days of history ending today (two years, so each period has one before it to compare with). */
export function sampleHistory(state: State, now: number): Day[] {
  const real = activityByDay(state)
  const today = new Date(now)
  const studyDays = state.settings.days
  const out: Day[] = []
  for (let i = 729; i >= 0; i--) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
    const seed = date.getFullYear() * 400 + date.getMonth() * 32 + date.getDate()
    const r = (k: number) => rand(seed * 7 + k)
    const growth = 1 - i / 900 // you practise a bit more, and better, as the year goes on
    const study = studyDays.length === 0 || studyDays.includes(date.getDay())
    let answers = real.get(dayKey(date.getTime())) ?? (i < 35 ? 0 : study ? (r(1) < 0.82 ? Math.round((4 + r(2) * 14) * growth) : 0) : r(3) < 0.12 ? 2 + Math.round(r(4) * 3) : 0)
    if (i === 0) answers = Math.max(answers, 0)
    const acc = Math.min(0.95, 0.6 + 0.3 * growth + (r(5) - 0.5) * 0.12)
    const right = Math.round(answers * acc)
    const learnt = answers ? (r(6) < 0.22 + answers / 60 ? 1 + (r(7) < 0.25 ? 1 : 0) : 0) : 0
    const meetings = study && r(8) < 0.55 ? 1 + (r(9) < 0.3 ? 1 : 0) : 0
    const used = meetings && r(10) < 0.18 + 0.2 * growth ? 1 : 0
    const weakSpots = meetings ? Math.max(1, Math.round(meetings * (9 - 5 * growth + (r(11) - 0.5) * 4))) : 0
    out.push({ date, answers, right, minutes: Math.round(answers * 0.7), learnt, used, meetings, weakSpots })
  }
  return out
}

export interface Bucket {
  label: string // short axis label
  title: string // tooltip title
  days: Day[]
}

const sum = (ds: Day[], k: keyof Omit<Day, 'date'>) => ds.reduce((a, d) => a + d[k], 0)
export const total = sum

/** Days in the period, and in the period before it. */
export function periodDays(history: Day[], p: Period) {
  const n = PERIODS.find((x) => x.id === p)!.days
  return { current: history.slice(-n), previous: history.slice(-2 * n, -n) }
}

/** Bars per day for a week or month, per week for a quarter, per month for a year. */
export function buckets(days: Day[], p: Period): Bucket[] {
  const md = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  if (p === 'week' || p === 'month')
    return days.map((d) => ({
      label: p === 'week' ? d.date.toLocaleDateString(undefined, { weekday: 'short' }) : String(d.date.getDate()),
      title: d.date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }),
      days: [d],
    }))
  if (p === 'quarter') {
    const out: Bucket[] = []
    for (let end = days.length; end > 0; end -= 7) {
      const w = days.slice(Math.max(0, end - 7), end)
      out.unshift({ label: md(w[0].date), title: `Week of ${md(w[0].date)}`, days: w })
    }
    return out
  }
  const byMonth = new Map<string, Day[]>()
  for (const d of days) {
    const k = `${d.date.getFullYear()}-${d.date.getMonth()}`
    byMonth.set(k, [...(byMonth.get(k) ?? []), d])
  }
  return [...byMonth.values()].map((ds) => ({
    label: ds[0].date.toLocaleDateString(undefined, { month: 'short' }),
    title: ds[0].date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    days: ds,
  }))
}
