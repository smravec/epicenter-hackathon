// Contract for translating improved call sentences into the learner's mother
// tongue. Shared by the server endpoint (structured-output schema) and the browser.
import { z } from 'zod'

export const TranslateInputSchema = z.object({
  native_language: z.string().min(1), // e.g. "Finnish"
  items: z
    .array(
      z.object({
        id: z.string(),
        sentence: z.string().min(1), // improved English sentence
        phrases: z.array(z.string().min(1)).min(1), // the English phrases being learnt, each appearing in the sentence
      }),
    )
    .min(1)
    .max(40),
})

export const TranslateOutputSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      translation: z.string(), // the sentence in the mother tongue, each phrase's rendering wrapped in {braces}
      phrase_translations: z.array(z.string()), // each phrase alone in the mother tongue, in the same order as `phrases`
    }),
  ),
})

export type TranslateInput = z.infer<typeof TranslateInputSchema>
export type TranslateOutput = z.infer<typeof TranslateOutputSchema>
