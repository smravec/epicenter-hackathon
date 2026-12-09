// Contract for practice sentences: Claude writes sentences the learner would plausibly say
// in their own meetings, using each studied expression. The learner sees only the
// mother-tongue version and says it in English; the English sentence is the model answer.
import { z } from 'zod'

export const PracticeInputSchema = z.object({
  native_language: z.string().min(1), // e.g. "Finnish"
  // The learner's own turns from their meetings: topics, names and the words they actually use.
  speaker_lines: z.array(z.string()).max(120),
  phrases: z
    .array(z.object({ id: z.string(), phrase: z.string().min(1), meaning: z.string().optional() }))
    .min(1)
    .max(8),
})

export const PracticeOutputSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      sentences: z.array(
        z.object({
          english: z.string(), // the sentence in English with the studied phrase wrapped in {braces}, exactly once
          native: z.string(), // the same sentence in the mother tongue with the phrase's rendering wrapped in {braces}
        }),
      ),
    }),
  ),
})

export type PracticeInput = z.infer<typeof PracticeInputSchema>
export type PracticeOutput = z.infer<typeof PracticeOutputSchema>
