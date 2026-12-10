// Production server (Hetzner, Docker): serves the built app from dist/ and the same API the
// Vite dev server serves: /api/analyze|translate|lookup|practice|judge (Claude, key stays here)
// and /api/meet-bot. Run with `node server/prod.ts` after `npm run build`; PORT defaults to 3000.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyze, isConfigured, type ApiResult } from './analyze.ts'
import { translate } from './translate.ts'
import { lookup } from './lookup.ts'
import { practice } from './practice.ts'
import { judge } from './judge.ts'
import { handle as meetBot } from '../meetbot-api.ts'

const DIST = fileURLToPath(new URL('../dist/', import.meta.url))
const PORT = Number(process.env.PORT ?? 3000)

const ROUTES: Record<string, (body: unknown) => Promise<ApiResult>> = {
  '/api/analyze': analyze,
  '/api/translate': translate,
  '/api/lookup': lookup,
  '/api/practice': practice,
  '/api/judge': judge,
}

// Protecting the Anthropic budget when a crowd tries the app at once:
// - answers that depend only on the request (practice sentences, translations, lookups) are
//   kept, so the same request is sent to Claude once: e.g. the sample expressions' sentences
//   in a mother tongue that src/lib/demoVocabulary.ts doesn't cover;
// - each visitor may make at most PER_IP_PER_MIN Claude requests a minute, and the whole
//   server at most MAX_IN_FLIGHT at a time; past that the app gets 429 and falls back.
const CACHED = new Set(['/api/practice', '/api/translate', '/api/lookup'])
const CACHE_MAX = 2000
const cache = new Map<string, ApiResult>()
const pending = new Map<string, Promise<ApiResult>>()
const PER_IP_PER_MIN = 60 // generous: a demo audience on one Wi-Fi shares one address
const MAX_IN_FLIGHT = 8
const hits = new Map<string, number[]>()
let inFlight = 0

function clientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'] // set by Caddy in front of this server
  return (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0].trim() || req.socket.remoteAddress || '?'
}

/** True if this visitor is over the per-minute limit (and counts the request otherwise). */
function limited(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000)
  if (recent.length >= PER_IP_PER_MIN) {
    hits.set(ip, recent)
    return true
  }
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 10_000) for (const [k, v] of hits) if (!v.some((t) => now - t < 60_000)) hits.delete(k)
  return false
}

async function callClaude(path: string, route: (body: unknown) => Promise<ApiResult>, body: unknown, ip: string): Promise<ApiResult> {
  const key = CACHED.has(path) ? `${path}|${JSON.stringify(body)}` : ''
  const hit = key && cache.get(key)
  if (hit) return hit
  const same = key && pending.get(key) // the same request is already on its way: share its answer
  if (same) return same
  if (limited(ip)) return { status: 429, json: { error: 'rate_limited', message: 'Too many requests, try again in a minute.' } }
  if (inFlight >= MAX_IN_FLIGHT) return { status: 429, json: { error: 'busy', message: 'The AI is busy right now, try again shortly.' } }
  inFlight++
  const run = route(body).finally(() => {
    inFlight--
    if (key) pending.delete(key)
  })
  if (key) pending.set(key, run)
  const result = await run
  if (key && result.status === 200) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!)
    cache.set(key, result)
  }
  return result
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

function send(res: ServerResponse, status: number, json: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(json))
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  let data = ''
  for await (const chunk of req) {
    data += chunk
    if (data.length > 5_000_000) throw new Error('too_large')
  }
  return JSON.parse(data)
}

function serveFile(req: IncomingMessage, res: ServerResponse, path: string) {
  const rel = normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, '')
  let file = join(DIST, rel)
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html') // HashRouter: one page
  const type = TYPES[extname(file)] ?? 'application/octet-stream'
  res.setHeader('Content-Type', type)
  // Hashed build assets never change; the page itself is always revalidated.
  res.setHeader('Cache-Control', file.includes(`${join(DIST, 'assets')}`) ? 'public, max-age=31536000, immutable' : 'no-cache')
  if (req.method === 'HEAD') return res.end()
  createReadStream(file).pipe(res)
}

createServer(async (req, res) => {
  const path = (req.url ?? '/').split('?')[0]
  try {
    if (path === '/api/meet-bot' || path.startsWith('/api/meet-bot/')) {
      req.url = (req.url ?? '').slice('/api/meet-bot'.length) || '/'
      return await meetBot(req, res)
    }
    const route = ROUTES[path.replace(/\/+$/, '')]
    if (route) {
      if (req.method === 'GET') return send(res, 200, { configured: isConfigured() })
      if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' })
      let body: unknown
      try {
        body = await readJson(req)
      } catch {
        return send(res, 400, { error: 'invalid_json' })
      }
      const result = await callClaude(path.replace(/\/+$/, ''), route, body, clientIp(req))
      return send(res, result.status, result.json)
    }
    if (path.startsWith('/api/')) return send(res, 404, { error: 'not_found' })
    serveFile(req, res, path)
  } catch (e) {
    console.error(`[${path}]`, e)
    if (!res.headersSent) send(res, 500, { error: 'server_error', message: 'The request failed on the server.' })
    else res.end()
  }
}).listen(PORT, () => console.log(`BetterSaid on :${PORT} (Claude ${isConfigured() ? 'configured' : 'not configured'})`))
