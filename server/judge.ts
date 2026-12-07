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

const SYSTEM = `You check spoken answers in a language-learning drill. The learner sees a sentence in their mother tongue and must say it in English using a specific target phrase.

The exact-match checker already rejected the answer. Decide whether the learner nevertheless used the target phrase acceptably:
- ACCEPT when the phrase is clearly there in a natural variant: a different object or pronoun ("go over this" / "go over it" / "go over the contract"), a different tense or person ("went over", "goes over"), a split phrasal verb ("go it over" only if natural), articles or contractions changed, or small speech-to-text slips.
- REJECT when the learner avoided the phrase and said the idea with other words (e.g. "discuss" instead of "go over"), used the weak wording the phrase replaces, or the phrase is missing or ungrammatical.
The rest of the sentence does not need to match the reference; only judge the target phrase.
Write the reason as one short sentence addressed to the learner.`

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
