// Vercel function: POST /api/analyze runs the analysis, GET reports whether it is configured.
// In local development the same handler is served by the Vite dev server (vite.config.ts).
import { analyze, isConfigured } from '../server/analyze.ts'

interface Req {
  method?: string
  body?: unknown
}
interface Res {
  status(code: number): { json(body: unknown): void }
}

export default async function handler(req: Req, res: Res) {
  if (req.method === 'GET') return res.status(200).json({ configured: isConfigured() })
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' })
  const result = await analyze(req.body)
  res.status(result.status).json(result.json)
}
