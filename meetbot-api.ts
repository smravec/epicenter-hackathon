import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { createBot, getStatus, getBot, leave } from './google-meets-bot/src/baas.ts'

// Dev/preview-server API for the "Send bot to a Google Meet" box on the Calls page.
// The Meeting BaaS key stays on this server (google-meets-bot/.env), never in the browser.
//   POST /api/meet-bot            { url }  → { id }
//   GET  /api/meet-bot/:id                 → { status, error? }
//   POST /api/meet-bot/:id/leave           → { ok: true }

const ENV = fileURLToPath(new URL('./google-meets-bot/.env', import.meta.url))

// Read the key file whenever the key is missing, so a running dev server picks up
// a .env that was added after it started.
function loadKey() {
  if (!process.env.MEETINGBAAS_API_KEY && existsSync(ENV)) process.loadEnvFile(ENV)
}
const MEET = /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/i

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = ''
  for await (const chunk of req) raw += chunk
  return raw ? JSON.parse(raw) : {}
}

function send(res: ServerResponse, code: number, body: unknown) {
  res.statusCode = code
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const path = (req.url ?? '/').split('?')[0].replace(/\/+$/, '')
  try {
    loadKey()
    if (req.method === 'POST' && path === '') {
      const { url } = await readJson(req)
      if (typeof url !== 'string' || !MEET.test(url.trim())) return send(res, 400, { error: 'Paste a Google Meet link like https://meet.google.com/abc-defg-hij' })
      return send(res, 200, { id: await createBot(url.trim(), 'Epicenter Notetaker', false) })
    }
    const m = path.match(/^\/([\w-]+)(\/leave)?$/)
    if (m && req.method === 'POST' && m[2]) {
      await leave(m[1])
      return send(res, 200, { ok: true })
    }
    if (m && req.method === 'GET' && !m[2]) {
      const { status } = await getStatus(m[1])
      if (status === 'failed') {
        const d = await getBot(m[1]).catch(() => null)
        return send(res, 200, { status, error: [d?.error_code, d?.error_message].filter(Boolean).join(': ') || 'the bot failed' })
      }
      return send(res, 200, { status })
    }
    send(res, 404, { error: 'not found' })
  } catch (err) {
    send(res, 500, { error: (err as Error).message })
  }
}

export function meetBotApi(): Plugin {
  loadKey()
  return {
    name: 'meet-bot-api',
    configureServer: (server) => void server.middlewares.use('/api/meet-bot', handle),
    configurePreviewServer: (server) => void server.middlewares.use('/api/meet-bot', handle),
  }
}
