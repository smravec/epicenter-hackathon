import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import type { IncomingMessage } from 'node:http'
import { meetBotApi } from './meetbot-api.ts'

// Serves /api/analyze, /api/translate, /api/lookup, /api/practice and /api/judge from the dev server with the same
// handlers the Vercel functions use, so the Anthropic key stays server-side.
function analysisApi(): Plugin {
  const readBody = (req: IncomingMessage) =>
    new Promise<string>((resolve, reject) => {
      let data = ''
      req.on('data', (c) => (data += c))
      req.on('end', () => resolve(data))
      req.on('error', reject)
    })
  return {
    name: 'analysis-api',
    configureServer(server) {
      const routes = {
        '/api/analyze': async (body: unknown) => ((await server.ssrLoadModule('/server/analyze.ts')) as typeof import('./server/analyze.ts')).analyze(body),
        '/api/translate': async (body: unknown) => ((await server.ssrLoadModule('/server/translate.ts')) as typeof import('./server/translate.ts')).translate(body),
        '/api/lookup': async (body: unknown) => ((await server.ssrLoadModule('/server/lookup.ts')) as typeof import('./server/lookup.ts')).lookup(body),
        '/api/practice': async (body: unknown) => ((await server.ssrLoadModule('/server/practice.ts')) as typeof import('./server/practice.ts')).practice(body),
        '/api/judge': async (body: unknown) => ((await server.ssrLoadModule('/server/judge.ts')) as typeof import('./server/judge.ts')).judge(body),
      }
      for (const [path, handle] of Object.entries(routes)) {
        server.middlewares.use(path, async (req, res) => {
          const send = (status: number, json: unknown) => {
            res.statusCode = status
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(json))
          }
          try {
            const mod = (await server.ssrLoadModule('/server/analyze.ts')) as typeof import('./server/analyze.ts')
            if (req.method === 'GET') return send(200, { configured: mod.isConfigured() })
            if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' })
            let body: unknown
            try {
              body = JSON.parse(await readBody(req))
            } catch {
              return send(400, { error: 'invalid_json' })
            }
            const result = await handle(body)
            send(result.status, result.json)
          } catch (e) {
            server.config.logger.error(`[${path}] ${e instanceof Error ? e.stack : String(e)}`)
            send(500, { error: 'server_error', message: 'The request failed on the server.' })
          }
        })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load ANTHROPIC_* from .env / .env.local into the dev server's process (never into the client bundle).
  for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), 'ANTHROPIC_'))) process.env[k] ??= v
  return { plugins: [react(), analysisApi(), meetBotApi()] }
})
