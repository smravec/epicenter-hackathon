// Writes practice sentences for studied expressions in the learner's own voice, built from
// their meeting turns. Same hosting as translate.ts: Vite dev server locally, api/practice.ts on Vercel.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { PracticeInputSchema, PracticeOutputSchema } from '../shared/practice-contract.ts'
import { apiError, isConfigured, type ApiResult } from './analyze.ts'

const MODEL = 'claude-opus-5-5'

const SYSTEM = `You write practice sentences for a non-native professional who is learning English expressions for work meetings.

The learner sees only the mother-tongue sentence and must say it in English, using the studied expression. So every sentence must be one this learner would naturally say in their own meetings:
- Base it on speaker_lines: their topics, projects, names, products and the everyday words they already use. Reuse their vocabulary; do not introduce rare words.
- Keep it short and spoken: 6–14 words, first person or addressed to colleagues, like a line from a real call.
- Use the studied expression exactly once, in its natural form, and wrap it in single curly braces in the English sentence, e.g. "I don't have {bandwidth} to look into it right now."
- Write the mother-tongue sentence as a native speaker would say it in a meeting, and wrap the words that render the expression in single curly braces. Never leave English words in it (names and product terms excepted). It must not reveal the English expression.

Return 3 different sentences for every phrase, with its id, in the same order.`

export async function practice(body: unknown): Promise<ApiResult> {
  if (!isConfigured()) return { status: 503, json: { error: 'not_configured', message: 'Set ANTHROPIC_API_KEY on the server to write practice sentences.' } }
  const input = PracticeInputSchema.safeParse(body)
  if (!input.success) return { status: 400, json: { error: 'invalid_input', message: input.error.issues[0]?.message ?? 'Invalid input' } }

  const client = new Anthropic()
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 12000,
      output_config: { format: betaZodOutputFormat(PracticeOutputSchema) },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: JSON.stringify(input.data) }],
    })
    if (response.stop_reason === 'refusal') return { status: 502, json: { error: 'refusal', message: 'The model declined to write these sentences.' } }
    if (response.stop_reason === 'max_tokens') return { status: 502, json: { error: 'truncated', message: 'The answer was cut off.' } }
    const text = response.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('')
    const parsed = PracticeOutputSchema.safeParse((() => { try { return JSON.parse(text) } catch { return null } })())
    if (!parsed.success) return { status: 502, json: { error: 'invalid_output', message: 'The model did not return valid JSON.' } }
    return { status: 200, json: parsed.data }
  } catch (error) {
    return apiError(error)
  }
}
