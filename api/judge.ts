// Vercel function: POST /api/judge decides whether an answer used the studied phrase closely enough.
// In local development the same handler is served by the Vite dev server (vite.config.ts).
import { judge } from '../server/judge.ts'

interface Req {
  method?: string
  body?: unknown
}
interface Res {
  status(code: number): { json(body: unknown): void }
}

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })
  const result = await judge(req.body)
  res.status(result.status).json(result.json)
}
