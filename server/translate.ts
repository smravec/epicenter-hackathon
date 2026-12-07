// Translates improved call sentences into the learner's mother tongue, so the
// Calls page can show each improvement in both languages. Same hosting as
// analyze.ts: the Vite dev server locally, api/translate.ts on Vercel.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { TranslateInputSchema, TranslateOutputSchema } from '../shared/translate-contract.ts'
import { apiError, isConfigured, type ApiResult } from './analyze.ts'

const MODEL = 'claude-opus-5-5'

const SYSTEM = `You translate sentences from English work calls into the learner's mother tongue for a language-learning app.

Each item has an English sentence and the English phrases the learner is studying; each phrase appears in the sentence.
For each item return:
- translation: a natural translation of the whole sentence, as a native speaker would say it in a work call. Wrap the words that render each studied phrase in single curly braces, once per phrase, e.g. "Meidän täytyy {tehdä päätös} perjantaina."
- phrase_translations: each studied phrase alone in the mother tongue, in its dictionary-like form, in the same order as the phrases.

Keep names, product terms and numbers as they are. Return every item with its id, in the same order.`

export async function translate(body: unknown): Promise<ApiResult> {
  if (!isConfigured()) return { status: 503, json: { error: 'not_configured', message: 'Set ANTHROPIC_API_KEY on the server to enable translations.' } }
  const input = TranslateInputSchema.safeParse(body)
  if (!input.success) return { status: 400, json: { error: 'invalid_input', message: input.error.issues[0]?.message ?? 'Invalid input' } }

  const client = new Anthropic()
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      output_config: { format: betaZodOutputFormat(TranslateOutputSchema) },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: JSON.stringify(input.data) }],
    })
    if (response.stop_reason === 'refusal') return { status: 502, json: { error: 'refusal', message: 'The model declined to translate these sentences.' } }
    if (response.stop_reason === 'max_tokens') return { status: 502, json: { error: 'truncated', message: 'The translation was cut off.' } }
    if (!response.parsed_output) return { status: 502, json: { error: 'invalid_output', message: 'The model did not return valid JSON.' } }
    return { status: 200, json: response.parsed_output }
  } catch (error) {
    return apiError(error)
  }
}
