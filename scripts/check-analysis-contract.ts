// Checks the app-side validation against the review cases in the
// "Transcript analysis prompt" draft, using hand-written model outputs.
// Run: node scripts/check-analysis-contract.ts
import assert from 'node:assert/strict'
import { checkInput, priorityOf, validateAnalysis, type AnalysisInput, type Suggestion } from '../shared/analysis-contract.ts'

const input: AnalysisInput = {
  native_language: 'Korean',
  target_language: 'English',
  meetings: [
    {
      meeting_id: 'meeting-1',
      consent_confirmed: true,
      selected_speaker_id: 'learner',
      turns: [
        { turn_id: 't1', speaker_id: 'alex', timestamp: '00:19', text: 'What can we infer from the data? We cannot make a conclusion either.' },
        { turn_id: 't2', speaker_id: 'learner', timestamp: '00:25', text: 'We cannot make a conclusion based on these results yet.' },
        { turn_id: 't3', speaker_id: 'learner', timestamp: null, text: 'So we make a conclusion next week.' },
      ],
    },
  ],
  excluded_phrases: [{ phrase: 'think about', sense: 'consider' }],
}

const good: Suggestion = {
  phrase: 'draw a conclusion',
  sense: 'reach a judgment from evidence',
  original_expression: 'make a conclusion',
  original_sentence: 'We cannot make a conclusion based on these results yet.',
  improved_sentence: 'We cannot draw a conclusion based on these results yet.',
  improvement_type: 'collocation',
  explanation: 'The original meaning is clear. Draw a conclusion is the conventional collocation in this context.',
  native_meaning: '결론을 내리다',
  domain_score: 8,
  frequency_score: 6,
  improvement_score: 7,
  score_rationales: { domain: 'd', frequency: 'f', improvement: 'i' },
  observed_opportunities: 1,
  evidence: [{ meeting_id: 'meeting-1', turn_id: 't2', speaker_id: 'learner', timestamp: '00:25' }],
  confidence: 'high',
}
const run = (...s: Suggestion[]) => validateAnalysis({ domains: ['research'], suggestions: s }, input)
const reason = (s: Suggestion) => run(s).rejected[0]?.reason

assert.deepEqual(checkInput(input), [])
assert.equal(run(good).valid.length, 1, 'valid suggestion passes')
assert.equal(priorityOf(good), 4 * 8 + 3.5 * 6 + 2.5 * 7)
// Other speaker's turn cited as evidence
assert.match(reason({ ...good, evidence: [{ meeting_id: 'meeting-1', turn_id: 't1', speaker_id: 'alex', timestamp: '00:19' }] })!, /not the selected speaker/)
// Speaker relabelled to look like the learner
assert.match(reason({ ...good, evidence: [{ meeting_id: 'meeting-1', turn_id: 't1', speaker_id: 'learner', timestamp: '00:19' }] })!, /not the selected speaker/)
// Unknown turn
assert.match(reason({ ...good, evidence: [{ meeting_id: 'meeting-1', turn_id: 't9', speaker_id: 'learner', timestamp: null }] })!, /Unknown turn/)
// Altered quote ("cleaned up")
assert.match(reason({ ...good, original_sentence: 'We can not make a conclusion based on these results yet.' })!, /exact excerpt/)
// Timestamp mismatch
assert.match(reason({ ...good, evidence: [{ ...good.evidence[0], timestamp: '00:26' }] })!, /Timestamp/)
// observed_opportunities must equal distinct cited turns
assert.match(reason({ ...good, observed_opportunities: 3 })!, /observed_opportunities/)
const twoTurns = { ...good, observed_opportunities: 2, evidence: [...good.evidence, { meeting_id: 'meeting-1', turn_id: 't3', speaker_id: 'learner', timestamp: null }] }
assert.equal(run(twoTurns).valid.length, 1, 'two learner turns, count 2')
assert.match(reason({ ...twoTurns, evidence: [good.evidence[0], good.evidence[0]] })!, /cited twice/)
// Scores
assert.match(reason({ ...good, domain_score: 11 })!, /0–10/)
assert.match(reason({ ...good, improvement_score: 2 })!, /≤ 2/)
// Excluded phrase/sense
assert.match(reason({ ...good, phrase: 'Think about', sense: 'consider' })!, /Already/)
// A phrase excluded without a sense (hand-added or rule-based) is excluded in every sense
assert.match(validateAnalysis({ domains: [], suggestions: [good] }, { ...input, excluded_phrases: [{ phrase: 'Draw a conclusion', sense: '' }] }).rejected[0].reason, /Already/)
// Duplicate phrase+sense in one response
assert.equal(run(good, good).valid.length, 1)
// Empty suggestions is a valid result
assert.deepEqual(run().valid, [])
// Wrong shape is an error, not a silent empty list
assert.throws(() => validateAnalysis({ suggestions: [] }, input), /contract/)
assert.throws(() => validateAnalysis({ domains: [], suggestions: [{ ...good, improvement_type: 'grammar' }] }, input), /contract/)
// Input checks before calling the model
assert.match(checkInput({ ...input, meetings: [{ ...input.meetings[0], selected_speaker_id: 'nobody' }] })[0], /no turns/)
assert.match(checkInput({ ...input, meetings: [input.meetings[0], input.meetings[0]] })[0], /Duplicate meeting_id/)

console.log('analysis contract: all checks passed')
