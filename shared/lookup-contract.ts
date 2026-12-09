// Contract for looking up an expression the learner types on the Vocabulary page:
// its translation, a one-line meaning and a few examples of use at work.
import { z } from 'zod'

export const LookupInputSchema = z.object({
  phrase: z.string().min(1).max(120),
  native_language: z.string().min(1), // e.g. "Finnish"
})

export const LookupOutputSchema = z.object({
  phrase: z.string(), // the expression as it is usually written, corrected if it had a typo
  translation: z.string(), // the expression in the mother tongue
  meaning: z.string(), // one short English sentence: what it means and when it is used
  examples: z.array(z.object({ english: z.string(), native: z.string() })), // 3 examples from work meetings, each with its translation
})

export type LookupInput = z.infer<typeof LookupInputSchema>
export type LookupOutput = z.infer<typeof LookupOutputSchema>
