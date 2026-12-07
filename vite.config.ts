import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import type { IncomingMessage } from 'node:http'
import { meetBotApi } from './meetbot-api.ts'

// Serves /api/analyze from the dev server with the same handler the Vercel
// function uses, so the Anthropic key stays server-side.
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
      server.middlewares.use('/api/analyze', async (req, res) => {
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
          const result = await mod.analyze(body)
          send(result.status, result.json)
        } catch (e) {
          server.config.logger.error(`[analysis-api] ${e instanceof Error ? e.stack : String(e)}`)
          send(500, { error: 'server_error', message: 'Analysis failed on the server.' })
        }
      })
      // Close-enough check for practice answers (server/judge.ts).
      server.middlewares.use('/api/judge', async (req, res) => {
        const send = (status: number, json: unknown) => {
          res.statusCode = status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(json))
        }
        try {
          if (req.method !== 'POST') return send(405, { error: 'method_not_allowed' })
          const mod = (await server.ssrLoadModule('/server/judge.ts')) as typeof import('./server/judge.ts')
          let body: unknown
          try {
            body = JSON.parse(await readBody(req))
          } catch {
            return send(400, { error: 'invalid_json' })
          }
          const result = await mod.judge(body)
          send(result.status, result.json)
        } catch (e) {
          server.config.logger.error(`[judge-api] ${e instanceof Error ? e.stack : String(e)}`)
          send(500, { error: 'server_error', message: 'The check failed on the server.' })
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load ANTHROPIC_* from .env / .env.local into the dev server's process (never into the client bundle).
  for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), 'ANTHROPIC_'))) process.env[k] ??= v
  return { plugins: [react(), analysisApi(), meetBotApi()] }
})
