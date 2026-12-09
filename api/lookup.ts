// Vercel function: POST /api/lookup looks up an expression: translation, meaning and examples of use.
// In local development the same handler is served by the Vite dev server (vite.config.ts).
import { lookup } from '../server/lookup.ts'

interface Req {
  method?: string
  body?: unknown
}
interface Res {
  status(code: number): { json(body: unknown): void }
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })
  const result = await lookup(req.body)
  res.status(result.status).json(result.json)
}
