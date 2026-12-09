// Vercel function: POST /api/practice writes practice sentences in the learner's own voice.
// In local development the same handler is served by the Vite dev server (vite.config.ts).
import { practice } from '../server/practice.ts'

interface Req {
  method?: string
  body?: unknown
}
interface Res {
  status(code: number): { json(body: unknown): void }
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })
  const result = await practice(req.body)
  res.status(result.status).json(result.json)
}
