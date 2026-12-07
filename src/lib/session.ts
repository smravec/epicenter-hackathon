// What goes into a practice session, following learning-model/lesson.ts:
// due phrases first (the earliest due is the most forgotten), then up to
// MAX_NEW new phrases from the top of the study list, capped by Settings.
import { LESSON } from '../../learning-model/lesson.ts'
import type { Phrase, Settings } from '../types'

export const MAX_NEW = LESSON.maxNew

/** Priority used to rank new phrases: the AI's unrounded 4D + 3.5F + 2.5W, or the rule-based score. */
export const priorityValue = (p: Phrase) => p.ai?.priority ?? p.priority.score

export function byPriority(a: Phrase, b: Phrase) {
  return (
    priorityValue(b) - priorityValue(a) ||
    (b.ai?.scores.improvement ?? 0) - (a.ai?.scores.improvement ?? 0) ||
    (b.ai?.scores.domain ?? 0) - (a.ai?.scores.domain ?? 0) ||
    a.id.localeCompare(b.id)
  )
}

export interface Plan {
  due: Phrase[] // active phrases due now, most overdue first
  later: Phrase[] // active phrases not due yet, soonest first
  fresh: Phrase[] // new phrases, highest priority first
  session: Phrase[] // what the next session practises
}

export function planSession(phrases: Phrase[], now: number, s: Settings): Plan {
  const active = phrases.filter((p) => p.status === 'active').sort((a, b) => (a.nextDue ?? 0) - (b.nextDue ?? 0))
  const due = active.filter((p) => (p.nextDue ?? 0) <= now)
  const later = active.filter((p) => (p.nextDue ?? 0) > now)
  const fresh = phrases.filter((p) => p.status === 'new').sort(byPriority)
  const newCount = Math.min(MAX_NEW, fresh.length, s.perSession)
  const session = [...due.slice(0, s.perSession - newCount), ...fresh.slice(0, newCount)]
  return { due, later, fresh, session }
}

/** Opened by hand with nothing due and nothing new: practise the phrases coming up next. */
export function sessionQueue(phrases: Phrase[], now: number, s: Settings): string[] {
  const plan = planSession(phrases, now, s)
  return (plan.session.length ? plan.session : plan.later.slice(0, s.perSession)).map((p) => p.id)
}
