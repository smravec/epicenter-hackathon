// Contract between the app and the transcript-analysis model, per the team's
// "Transcript analysis prompt" draft. Shared by the server endpoint (which
// sends it to Claude as the structured-output schema) and the browser (which
// validates the result again before showing anything).
import { z } from 'zod'

export const IMPROVEMENT_TYPES = ['collocation', 'word_choice', 'precision', 'vague_reference', 'circumlocution', 'naturalness'] as const

// ---- input envelope (the model's user message) ----

export const TurnSchema = z.object({
  turn_id: z.string(),
  speaker_id: z.string(),
  timestamp: z.string().nullable(),
  text: z.string(),
})

export const MeetingSchema = z.object({
  meeting_id: z.string(),
  consent_confirmed: z.literal(true),
  selected_speaker_id: z.string(),
  turns: z.array(TurnSchema).min(1),
})

export const AnalysisInputSchema = z.object({
  native_language: z.string().min(1),
  target_language: z.string().min(1),
  meetings: z.array(MeetingSchema).min(1),
  excluded_phrases: z.array(z.object({ phrase: z.string(), sense: z.string() })),
})

export type AnalysisInput = z.infer<typeof AnalysisInputSchema>

/** Checks the prompt says the application must do before calling the model. Returns problems, empty when valid. */
export function checkInput(input: AnalysisInput): string[] {
  const problems: string[] = []
  const meetingIds = new Set<string>()
  for (const m of input.meetings) {
    if (meetingIds.has(m.meeting_id)) problems.push(`Duplicate meeting_id ${m.meeting_id}`)
    meetingIds.add(m.meeting_id)
    const turnIds = new Set<string>()
    for (const t of m.turns) {
      if (turnIds.has(t.turn_id)) problems.push(`Duplicate turn_id ${t.turn_id} in ${m.meeting_id}`)
      turnIds.add(t.turn_id)
    }
    if (!m.turns.some((t) => t.speaker_id === m.selected_speaker_id)) problems.push(`Selected speaker has no turns in ${m.meeting_id}`)
  }
  return problems
}

// ---- output (the model's JSON object) ----
// Score bounds and evidence references are checked in code (validateAnalysis),
// not in the schema, so a bad value is reported instead of silently coerced.

export const EvidenceSchema = z.object({
  meeting_id: z.string(),
  turn_id: z.string(),
  speaker_id: z.string(),
  timestamp: z.string().nullable(),
})

export const SuggestionSchema = z.object({
  phrase: z.string(),
  sense: z.string(),
  original_expression: z.string(),
  original_sentence: z.string(),
  improved_sentence: z.string(),
  improvement_type: z.enum(IMPROVEMENT_TYPES),
  explanation: z.string(),
  native_meaning: z.string(),
  domain_score: z.number(),
  frequency_score: z.number(),
  improvement_score: z.number(),
  score_rationales: z.object({ domain: z.string(), frequency: z.string(), improvement: z.string() }),
  observed_opportunities: z.number(),
  evidence: z.array(EvidenceSchema),
  confidence: z.enum(['high', 'medium']),
})

export const AnalysisOutputSchema = z.object({
  domains: z.array(z.string()),
  suggestions: z.array(SuggestionSchema),
})

export type Suggestion = z.infer<typeof SuggestionSchema>
export type AnalysisOutput = z.infer<typeof AnalysisOutputSchema>

// ---- app-side validation of the model output ----

export interface Rejected {
  phrase: string
  reason: string
}

const key = (phrase: string, sense: string) => `${phrase.trim().toLowerCase()}|${sense.trim().toLowerCase()}`
const inRange = (n: number) => Number.isFinite(n) && n >= 0 && n <= 10

/**
 * Developer responsibilities from the prompt draft: validate shape, score
 * bounds, exact evidence references and quotations; reject invalid evidence
 * instead of repairing it. Suggestions with W <= 2 or an excluded phrase/sense
 * are dropped too.
 */
export function validateAnalysis(raw: unknown, input: AnalysisInput): { output: AnalysisOutput; valid: Suggestion[]; rejected: Rejected[] } {
  const parsed = AnalysisOutputSchema.safeParse(raw)
  if (!parsed.success) throw new Error(`Model output does not match the contract: ${parsed.error.issues[0]?.message ?? 'invalid shape'}`)
  const output = parsed.data
  const meetings = new Map(input.meetings.map((m) => [m.meeting_id, { m, turns: new Map(m.turns.map((t) => [t.turn_id, t])) }]))
  const excluded = new Set(input.excluded_phrases.map((e) => key(e.phrase, e.sense)))
  // An exclusion with an empty sense (a phrase added by hand or by the rule-based finder) covers every sense.
  const excludedAnySense = new Set(input.excluded_phrases.filter((e) => !e.sense.trim()).map((e) => key(e.phrase, '')))
  const seen = new Set<string>()
  const valid: Suggestion[] = []
  const rejected: Rejected[] = []

  for (const s of output.suggestions) {
    const reject = (reason: string) => rejected.push({ phrase: s.phrase, reason })
    if (!s.phrase.trim() || !s.sense.trim()) { reject('Empty phrase or sense'); continue }
    if (![s.domain_score, s.frequency_score, s.improvement_score].every(inRange)) { reject('Score outside 0–10'); continue }
    if (s.improvement_score <= 2) { reject('Improvement score ≤ 2'); continue }
    const k = key(s.phrase, s.sense)
    if (excluded.has(k) || excludedAnySense.has(key(s.phrase, ''))) { reject('Already rejected, accepted or known'); continue }
    if (seen.has(k)) { reject('Duplicate phrase and sense'); continue }
    if (s.evidence.length === 0) { reject('No evidence'); continue }

    let problem = ''
    const turnKeys = new Set<string>()
    let quotedInEvidence = false
    for (const e of s.evidence) {
      const meeting = meetings.get(e.meeting_id)
      const turn = meeting?.turns.get(e.turn_id)
      if (!meeting || !turn) { problem = `Unknown turn ${e.meeting_id}/${e.turn_id}`; break }
      if (e.speaker_id !== turn.speaker_id || turn.speaker_id !== meeting.m.selected_speaker_id) { problem = `Turn ${e.turn_id} is not the selected speaker's`; break }
      if (e.timestamp !== turn.timestamp) { problem = `Timestamp mismatch on ${e.turn_id}`; break }
      const tk = `${e.meeting_id}/${e.turn_id}`
      if (turnKeys.has(tk)) { problem = `Turn ${e.turn_id} cited twice`; break }
      turnKeys.add(tk)
      if (turn.text.includes(s.original_sentence) && s.original_sentence.includes(s.original_expression)) quotedInEvidence = true
    }
    if (problem) { reject(problem); continue }
    if (!s.original_sentence.trim() || !s.original_expression.trim() || !quotedInEvidence) { reject('Quotation is not an exact excerpt of a cited turn'); continue }
    if (s.observed_opportunities !== turnKeys.size) { reject(`observed_opportunities (${s.observed_opportunities}) ≠ cited turns (${turnKeys.size})`); continue }

    seen.add(k)
    valid.push(s)
  }
  return { output, valid, rejected }
}

/** Application-owned priority from the prompt draft: 4D + 3.5F + 2.5W (0–100). */
export const priorityOf = (s: Pick<Suggestion, 'domain_score' | 'frequency_score' | 'improvement_score'>) =>
  4 * s.domain_score + 3.5 * s.frequency_score + 2.5 * s.improvement_score
