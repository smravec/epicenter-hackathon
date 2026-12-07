import { useSyncExternalStore } from 'react'

// Meeting bots sent from the Calls page. The dev server (meetbot-api.ts) talks to
// Meeting BaaS; here we keep the list of bots (in localStorage, so a reload doesn't
// lose them) and poll their status while they're in a call.

export interface MeetBot {
  id: string
  url: string
  code: string
  sentAt: number
  status: string // Meeting BaaS status
  error?: string
}

const KEY = 'epicenter-meet-bots'
export const FINAL = new Set(['completed', 'failed', 'transcribing'])

let bots: MeetBot[] = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as MeetBot[]
  } catch {
    return []
  }
})()
const listeners = new Set<() => void>()

function set(next: MeetBot[]) {
  bots = next
  localStorage.setItem(KEY, JSON.stringify(bots))
  listeners.forEach((l) => l())
}
const patch = (id: string, p: Partial<MeetBot>) => set(bots.map((b) => (b.id === id ? { ...b, ...p } : b)))

export function useMeetBots(): MeetBot[] {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => bots,
  )
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/meet-bot${path}`, { headers: { 'Content-Type': 'application/json' }, ...init })
  const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`)
  return body as T
}

export async function sendBot(url: string): Promise<void> {
  const { id } = await api<{ id: string }>('', { method: 'POST', body: JSON.stringify({ url }) })
  const code = url.match(/[a-z]{3}-[a-z]{4}-[a-z]{3}/i)?.[0] ?? url
  set([...bots, { id, url: url.trim(), code, sentAt: Date.now(), status: 'queued' }])
}

export async function leaveBot(id: string): Promise<void> {
  await api(`/${id}/leave`, { method: 'POST', body: '{}' })
}

export const dismissBot = (id: string) => set(bots.filter((b) => b.id !== id))

// Polls the status of bots that are still joining or in a call.
let polling = false
export function startPolling(): () => void {
  const tick = async () => {
    if (polling) return
    polling = true
    try {
      for (const b of bots.filter((x) => !FINAL.has(x.status))) {
        try {
          const r = await api<{ status: string; error?: string }>(`/${b.id}`)
          if (r.status !== b.status || r.error !== b.error) patch(b.id, { status: r.status, error: r.error })
        } catch (err) {
          patch(b.id, { error: (err as Error).message })
        }
      }
    } finally {
      polling = false
    }
  }
  void tick()
  const t = setInterval(tick, 3000)
  return () => clearInterval(t)
}
