// Looks up an expression the learner wants to add on the Vocabulary page: translation,
// meaning and examples of use. Same hosting as translate.ts: Vite dev server locally, api/lookup.ts on Vercel.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { LookupInputSchema, LookupOutputSchema } from '../shared/lookup-contract.ts'
import { apiError, isConfigured, type ApiResult } from './analyze.ts'

const MODEL = 'claude-opus-5-5'

const SYSTEM = `You help a non-native professional learn English expressions for work meetings.

Given an English expression and the learner's mother tongue, return:
- phrase: the expression as it is usually written (fix an obvious typo, keep the learner's wording otherwise)
- translation: the expression in the mother tongue, as a native speaker would say it at work
- meaning: one short, plain English sentence on what it means and when to use it
- examples: exactly 3 natural sentences from work meetings that use the expression, each with its translation into the mother tongue`

export async function lookup(body: unknown): Promise<ApiResult> {
  if (!isConfigured()) return { status: 503, json: { error: 'not_configured', message: 'Set ANTHROPIC_API_KEY on the server to look up any expression.' } }
  const input = LookupInputSchema.safeParse(body)
  if (!input.success) return { status: 400, json: { error: 'invalid_input', message: input.error.issues[0]?.message ?? 'Invalid input' } }

  const client = new Anthropic()
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 2000,
      output_config: { format: betaZodOutputFormat(LookupOutputSchema) },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: JSON.stringify(input.data) }],
    })
    if (response.stop_reason === 'refusal') return { status: 502, json: { error: 'refusal', message: 'The model declined to look up this expression.' } }
    if (response.stop_reason === 'max_tokens') return { status: 502, json: { error: 'truncated', message: 'The answer was cut off.' } }
    if (!response.parsed_output) return { status: 502, json: { error: 'invalid_output', message: 'The model did not return valid JSON.' } }
    return { status: 200, json: response.parsed_output }
  } catch (error) {
    return apiError(error)
  }
}
