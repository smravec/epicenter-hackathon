// Read-only views of the store for the dashboard: the four stages of the
// vocabulary journey, labels for a phrase's kind and priority, meeting stats.
import type { Phrase, State, Transcript } from '../types'
import { byPriority, priorityValue } from './session'

export const TYPE_LABEL: Record<string, string> = {
  collocation: 'Collocation',
  word_choice: 'Word choice',
  precision: 'Precision',
  vague_reference: 'Vague reference',
  circumlocution: 'Circumlocution',
  naturalness: 'Naturalness',
}

/** The kind of improvement: the AI's type, or for the rule finder, grammar fixes (weakness ≥ 0.9) vs. better wording. */
export function kindOf(p: Phrase): string {
  if (p.ai) return TYPE_LABEL[p.ai.improvementType] ?? p.ai.improvementType
  if (p.source === 'manual') return 'Added by you'
  return p.priority.weakness >= 0.9 ? 'Grammar' : 'Word choice'
}

export function priorityLevel(p: Phrase): 'High' | 'Medium' | 'Low' {
  const v = priorityValue(p)
  return v >= 65 ? 'High' : v >= 45 ? 'Medium' : 'Low'
}

/** What the learner actually said instead of the phrase. */
export const originalOf = (p: Phrase) => p.ai?.originalExpression ?? p.occurrences[0]?.weak ?? null

export const latestCall = (s: State): Transcript | undefined => s.transcripts.at(-1)

export function journey(s: State) {
  const latest = latestCall(s)
  const fresh = s.phrases.filter((p) => p.status === 'new').sort(byPriority)
  const inLatest = (p: Phrase) => !!latest && p.occurrences.some((o) => o.transcriptId === latest.id)
  const discoveries = fresh.filter(inLatest)
  const backlog = fresh.filter((p) => !inLatest(p))
  const active = s.phrases.filter((p) => p.status === 'active')
  const learnt = s.phrases.filter((p) => p.status === 'learnt')
  const usedInCalls = learnt.filter((p) => p.learntVia === 'call' || p.usedIn.length > 0)
  return { latest, fresh, discoveries, backlog, active, learnt, usedInCalls }
}

/** Per-call counts: phrases found there that are still new, and phrases the learner used there. */
export function callStats(s: State, t: Transcript) {
  const found = s.phrases.filter((p) => p.status === 'new' && p.occurrences.some((o) => o.transcriptId === t.id)).length
  const used = s.phrases.filter((p) => p.usedIn.some((u) => u.transcriptId === t.id))
  return { found, used }
}

/** Rough session length: about a minute per expression. */
export const minutesFor = (n: number) => Math.max(1, Math.round(n * 1))
