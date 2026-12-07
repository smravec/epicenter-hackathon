// Server side of the "close enough" check: when the strict word match says an
// answer missed the studied phrase, Claude decides whether the learner used it
// in an acceptable form (another object, tense, small inflection) or not.
// Runs in the Vite dev server (vite.config.ts) and as a Vercel function (api/judge.ts).
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { isConfigured, type ApiResult } from './analyze.ts'

const MODEL = 'claude-opus-5-5'

export const JudgeInputSchema = z.object({
  phrase: z.string().min(1).max(200), // the phrase being studied, e.g. "go over"
  said: z.string().min(1).max(1000), // what the learner said (speech-to-text) or typed
  prompt: z.string().max(1000).optional(), // the sentence in the learner's mother tongue
  reference: z.string().max(1000).optional(), // the model English answer
})

const VerdictSchema = z.object({
  accept: z.boolean(),
  reason: z.string(), // one short sentence for the learner
})

const SYSTEM = `You check spoken answers in a language-learning drill. The learner sees a sentence in their mother tongue and says it in English; the drill is practising a target phrase.

The exact-match checker already rejected the answer because the target phrase is not there word for word. Decide whether the answer should still count as correct:
- ACCEPT a natural variant of the target phrase: another object or pronoun ("go over this" / "go over it"), another tense or person ("went over"), changed articles or contractions, small speech-to-text slips.
- ACCEPT a different phrase only if it is an equally natural, idiomatic English way to say the underlined part of the mother-tongue sentence with the same meaning (e.g. "go through" for "go over" when the sentence means reviewing something). Native speakers would use it here without hesitation.
- REJECT wording that is unidiomatic or a typical learner error ("discuss about", "explain me", "return to you" for "get back to you"), the weaker or vaguer wording the target phrase is meant to replace (e.g. "a big problem" for "a major blocker", "I think" for "My take is that"), a different meaning, or an answer where the idea is missing.
Only judge how the learner expressed the target phrase's part of the sentence; the rest does not need to match the reference.
Write the reason as one short sentence addressed to the learner. When you accept a different phrase, mention the target phrase as the one being practised.`

export async function judge(body: unknown): Promise<ApiResult> {
  if (!isConfigured()) return { status: 503, json: { error: 'not_configured', message: 'Set ANTHROPIC_API_KEY on the server to enable the close-enough check.' } }
  const input = JudgeInputSchema.safeParse(body)
  if (!input.success) return { status: 400, json: { error: 'invalid_input', message: input.error.issues[0]?.message ?? 'Invalid input' } }

  const client = new Anthropic()
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 2000,
      // A short yes/no judgement: low effort keeps it fast.
      output_config: { effort: 'low', format: betaZodOutputFormat(VerdictSchema) },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify(input.data) }],
    })
    if (response.stop_reason === 'refusal') return { status: 502, json: { error: 'refusal', message: 'The model declined to check this answer.' } }
    if (!response.parsed_output) return { status: 502, json: { error: 'invalid_output', message: 'The model did not return a verdict.' } }
    return { status: 200, json: response.parsed_output }
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return { status: 401, json: { error: 'auth', message: 'The Anthropic API key was rejected.' } }
    if (error instanceof Anthropic.RateLimitError) return { status: 429, json: { error: 'rate_limited', message: 'Rate limited by the Anthropic API.' } }
    if (error instanceof Anthropic.APIError) return { status: 502, json: { error: 'api_error', message: `Anthropic API error ${error.status ?? ''}`.trim() } }
    throw error
  }
}
