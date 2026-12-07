// The four stages of the vocabulary journey, derived from phrase status only:
// sessions still follow src/lib/session.ts (new phrases join by priority whether
// or not they were kept), so this is a view over the data, not a new workflow.
import type { Phrase, Transcript } from '../types'
import { byPriority, priorityValue } from './session'

export type Stage = 'discoveries' | 'backlog' | 'active' | 'yours' | 'removed'

export function stageOf(p: Phrase): Stage {
  if (p.status === 'rejected') return 'removed'
  if (p.status === 'learnt') return 'yours'
  if (p.status === 'active') return 'active'
  return p.keptAt || p.source === 'manual' ? 'backlog' : 'discoveries'
}

export function byStage(phrases: Phrase[]) {
  const out: Record<Stage, Phrase[]> = { discoveries: [], backlog: [], active: [], yours: [], removed: [] }
  for (const p of phrases) out[stageOf(p)].push(p)
  out.discoveries.sort(byPriority)
  out.backlog.sort(byPriority)
  out.active.sort((a, b) => (a.nextDue ?? 0) - (b.nextDue ?? 0))
  out.yours.sort((a, b) => (b.learntAt ?? 0) - (a.learntAt ?? 0))
  return out
}

export const STAGE_LABEL: Record<Stage, string> = {
  discoveries: 'New discoveries',
  backlog: 'Backlog',
  active: 'Active study',
  yours: 'Made yours',
  removed: 'Not for me',
}

const TYPE_LABEL: Record<string, string> = {
  collocation: 'Collocation',
  word_choice: 'Word choice',
  precision: 'Precision',
  vague_reference: 'Vague reference',
  circumlocution: 'Circumlocution',
  naturalness: 'Naturalness',
}

/** Kind of improvement: the AI's type, or for the rule-based finder, grammar vs. phrasing from the rule's note. */
export function improvementType(p: Phrase): string | null {
  if (p.ai) return TYPE_LABEL[p.ai.improvementType] ?? p.ai.improvementType.replace(/_/g, ' ')
  if (p.source === 'manual') return 'Added by you'
  if (p.why) return /^grammar/i.test(p.why) ? 'Grammar' : 'Phrasing'
  return null
}

/** What the learner actually said, when known. */
export function originalOf(p: Phrase): string | null {
  return p.ai?.originalExpression ?? p.occurrences[0]?.weak ?? null
}

export type Level = 'High' | 'Medium' | 'Low'
export function priorityLevel(p: Phrase): Level {
  const v = priorityValue(p)
  return v >= 65 ? 'High' : v >= 45 ? 'Medium' : 'Low'
}

/** Phrases found in a call (new evidence) and phrases the learner used in it. */
export function callStats(t: Transcript, phrases: Phrase[]) {
  const found = phrases.filter((p) => p.status !== 'rejected' && p.occurrences.some((o) => o.transcriptId === t.id))
  const fresh = found.filter((p) => p.status === 'new')
  const used = phrases.filter((p) => p.usedIn.some((u) => u.transcriptId === t.id))
  return { found, fresh, used }
}

export function callDate(t: Transcript) {
  return t.date || new Date(t.uploadedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?'
