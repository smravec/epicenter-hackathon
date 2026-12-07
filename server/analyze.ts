// Server side of transcript analysis: one Claude call with the team's prompt.
// Runs in the Vite dev server (vite.config.ts) and as a Vercel function (api/analyze.ts),
// so the API key never reaches the browser.
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { AnalysisInputSchema, AnalysisOutputSchema, checkInput } from '../shared/analysis-contract.ts'
import { SYSTEM_PROMPT } from './prompt.ts'

const MODEL = 'claude-opus-5-5'

export interface ApiResult {
  status: number
  json: unknown
}

/** Whether a credential is configured. An `ant auth login` profile also works, but can't be detected cheaply here. */
export function isConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE)
}

export async function analyze(body: unknown): Promise<ApiResult> {
  if (!isConfigured()) return { status: 503, json: { error: 'not_configured', message: 'Set ANTHROPIC_API_KEY on the server to enable AI analysis.' } }

  const input = AnalysisInputSchema.safeParse(body)
  if (!input.success) return { status: 400, json: { error: 'invalid_input', message: input.error.issues[0]?.message ?? 'Invalid input' } }
  const problems = checkInput(input.data)
  if (problems.length) return { status: 400, json: { error: 'invalid_input', message: problems.join('; ') } }

  const client = new Anthropic()
  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      // Opus 5.5 defaults to medium effort; analysis quality matters more than speed here.
      output_config: { effort: 'high', format: betaZodOutputFormat(AnalysisOutputSchema) },
      // On a safety decline, re-run on a fallback model chosen by the API.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // The system prompt is frozen, so it is cached across runs.
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      messages: [{ role: 'user', content: JSON.stringify(input.data) }],
    })
    if (response.stop_reason === 'refusal') return { status: 502, json: { error: 'refusal', message: 'The model declined to analyze these transcripts.' } }
    if (response.stop_reason === 'max_tokens') return { status: 502, json: { error: 'truncated', message: 'The analysis was cut off. Try fewer calls at once.' } }
    if (!response.parsed_output) return { status: 502, json: { error: 'invalid_output', message: 'The model did not return valid JSON.' } }
    return { status: 200, json: { model: response.model, ...response.parsed_output } }
  } catch (error) {
    return apiError(error)
  }
}

/** Maps the SDK's typed errors to responses; anything else is rethrown as a server error. */
export function apiError(error: unknown): ApiResult {
  if (error instanceof Anthropic.AuthenticationError) return { status: 401, json: { error: 'auth', message: 'The Anthropic API key was rejected.' } }
  if (error instanceof Anthropic.RateLimitError) return { status: 429, json: { error: 'rate_limited', message: 'Rate limited by the Anthropic API. Try again shortly.' } }
  if (error instanceof Anthropic.BadRequestError) return { status: 502, json: { error: 'bad_request', message: error.message } }
  if (error instanceof Anthropic.APIError) return { status: 502, json: { error: 'api_error', message: `Anthropic API error ${error.status ?? ''}`.trim() } }
  throw error
}
