// Browser side of the AI transcript analysis: builds the input envelope from the
// app state, validates what the model returns (shared/analysis-contract.ts), and
// merges the suggestions into the study lists without touching learning history.
import { checkInput, priorityOf, validateAnalysis, type AnalysisInput, type Rejected, type Suggestion } from '../../shared/analysis-contract.ts'
import { trackedSpeaker } from './parse'
import { NATIVE_LANGUAGES, TARGET_LANGUAGES } from './sentences'
import type { Occurrence, Phrase, State } from '../types'

export interface BuiltInput {
  input: AnalysisInput | null
  skipped: { title: string; reason: string }[]
  signature: string
}

/** The input envelope: only consented calls with a tracked speaker (per call, or from Settings); turn IDs are positional per call. */
export function buildInput(state: State): BuiltInput {
  const skipped: BuiltInput['skipped'] = []
  const meetings: AnalysisInput['meetings'] = []
  for (const t of state.transcripts) {
    if (t.sample) continue // the sample call is never sent to the AI: its expressions are built in
    if (!t.consent) {
      skipped.push({ title: t.title, reason: 'no consent confirmed' })
      continue
    }
    const speaker = trackedSpeaker(t, state.learner)
    if (!speaker) {
      skipped.push({ title: t.title, reason: `${state.learner || 'the learner'} doesn't speak in it; pick a speaker for this call` })
      continue
    }
    meetings.push({
      meeting_id: t.id,
      consent_confirmed: true,
      selected_speaker_id: speaker,
      turns: t.lines.map((l, i) => ({ turn_id: `t${i + 1}`, speaker_id: l.speaker, timestamp: l.time || null, text: l.text })),
    })
  }
  const native_language = NATIVE_LANGUAGES[state.settings.native]
  const target_language = TARGET_LANGUAGES[state.settings.target]
  // Changing these re-runs the analysis; accepting or rejecting phrases does not.
  const signature = JSON.stringify([native_language, target_language, meetings.map((m) => [m.meeting_id, m.selected_speaker_id])])
  if (!meetings.length) return { input: null, skipped, signature }

  // Phrases not practised yet are open for the model to return again (with fresh evidence); the rest are settled.
  const excluded_phrases = state.phrases
    .filter((p) => p.status !== 'new' || p.source === 'manual')
    // Phrases not found by the AI have no sense; an empty sense excludes the phrase in every sense.
    .map((p) => ({ phrase: p.text, sense: p.ai?.sense ?? '' }))
  const input: AnalysisInput = { native_language, target_language, meetings, excluded_phrases }
  const problems = checkInput(input)
  if (problems.length) throw new Error(problems.join('; '))
  return { input, skipped, signature }
}

export interface AnalysisResult {
  domains: string[]
  model?: string
  valid: Suggestion[]
  rejected: Rejected[]
}

export class AnalysisUnavailable extends Error {}

export async function isAnalysisConfigured(): Promise<boolean> {
  try {
    const r = await fetch('api/analyze')
    return r.ok && Boolean(((await r.json()) as { configured?: boolean }).configured)
  } catch {
    return false
  }
}

export async function runAnalysis(input: AnalysisInput): Promise<AnalysisResult> {
  const r = await fetch('api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) })
  const body = (await r.json().catch(() => ({}))) as { error?: string; message?: string; model?: string }
  if (r.status === 503 || r.status === 404) throw new AnalysisUnavailable(body.message ?? 'AI analysis is not configured')
  if (!r.ok) throw new Error(body.message ?? `Analysis failed (${r.status})`)
  // Validate again here: never show feedback the evidence doesn't support.
  const { output, valid, rejected } = validateAnalysis(body, input)
  return { domains: output.domains, model: body.model, valid, rejected }
}

const phraseKey = (phrase: string, sense: string) => `${phrase.trim().toLowerCase()}|${sense.trim().toLowerCase()}`

/** Sort by unrounded priority, then W, then D, then the stable phrase ID. */
export function compareAi(a: Phrase, b: Phrase) {
  const x = a.ai!, y = b.ai!
  return y.priority - x.priority || y.scores.improvement - x.scores.improvement || y.scores.domain - x.scores.domain || a.id.localeCompare(b.id)
}

/**
 * Merge validated suggestions into the phrase list. A phrase/sense already in the
 * list keeps its status and learning history and only gets fresh evidence and
 * scores. New phrases the run no longer returns are dropped.
 */
export function mergeAi(phrases: Phrase[], valid: Suggestion[], state: State, now: number): Phrase[] {
  const lineOf = (meetingId: string, turnId: string) => state.transcripts.find((t) => t.id === meetingId)?.lines[Number(turnId.slice(1)) - 1]
  const incoming = new Map(valid.map((s) => [phraseKey(s.phrase, s.sense), s]))
  const out: Phrase[] = []
  const used = new Set<string>()

  const details = (s: Suggestion): Pick<Phrase, 'text' | 'why' | 'ai' | 'occurrences' | 'priority'> => {
    const occurrences: Occurrence[] = s.evidence.map((e) => ({
      transcriptId: e.meeting_id,
      time: e.timestamp ?? '',
      quote: lineOf(e.meeting_id, e.turn_id)?.text ?? s.original_sentence,
      weak: s.original_expression,
    }))
    const priority = priorityOf(s)
    return {
      text: s.phrase,
      why: s.explanation,
      occurrences,
      priority: { domainFit: s.domain_score / 10, frequency: s.frequency_score / 10, weakness: s.improvement_score / 10, score: Math.round(priority) },
      ai: {
        sense: s.sense,
        originalExpression: s.original_expression,
        originalSentence: s.original_sentence,
        improvedSentence: s.improved_sentence,
        improvementType: s.improvement_type,
        explanation: s.explanation,
        nativeMeaning: s.native_meaning,
        scores: { domain: s.domain_score, frequency: s.frequency_score, improvement: s.improvement_score },
        rationales: s.score_rationales,
        observed: s.observed_opportunities,
        confidence: s.confidence,
        priority,
      },
    }
  }

  for (const p of phrases) {
    if (p.source !== 'ai') {
      // Rule-based phrases not practised yet are replaced by the AI's.
      if (p.source === 'auto' && p.status === 'new') continue
      out.push(p)
      continue
    }
    const k = phraseKey(p.text, p.ai!.sense)
    const s = incoming.get(k)
    if (s) {
      used.add(k)
      out.push({ ...p, ...details(s) })
    } else if (p.status !== 'new') {
      out.push(p) // keep practised, removed and learnt phrases with their history
    }
  }
  for (const [k, s] of incoming) {
    if (used.has(k)) continue
    out.push({ id: crypto.randomUUID(), source: 'ai', status: 'new', createdAt: now, stage: 0, attempts: [], usedIn: [], ...details(s) })
  }
  return out
}
