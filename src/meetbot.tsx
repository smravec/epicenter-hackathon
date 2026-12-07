import { useEffect, useSyncExternalStore } from 'react'
import { useStore } from './store'
import type { Line } from './types'

// Meeting bots sent from the Calls page. The dev server (meetbot-api.ts) talks to
// Meeting BaaS; here we keep the list of bots (in localStorage, so a reload doesn't
// lose them) and poll each one until its transcript arrives, then add it as a call.

export interface MeetBot {
  id: string
  url: string
  code: string
  sentAt: number
  status: string // Meeting BaaS status, or 'done' once the transcript is added
  error?: string
}

type Utterance = { text: string; start: number; speaker: string | null }

const KEY = 'epicenter-meet-bots'
const FINAL = new Set(['done', 'failed'])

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

const pad = (n: number) => String(n).padStart(2, '0')
const hms = (sec: number) => {
  const s = Math.max(0, Math.floor(sec))
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

// Mounted once in App: polls unfinished bots and turns finished ones into calls.
export function MeetBotPoller() {
  const { dispatch } = useStore()
  useEffect(() => {
    let busy = false
    const tick = async () => {
      if (busy) return
      busy = true
      try {
        for (const b of bots.filter((x) => !FINAL.has(x.status))) {
          try {
            const r = await api<{ status: string; error?: string; utterances?: Utterance[] }>(`/${b.id}`)
            if (r.utterances) {
              const lines: Line[] = r.utterances
                .filter((u) => u.text.trim())
                .map((u) => ({ speaker: u.speaker ?? 'Unknown', time: hms(u.start), text: u.text.trim() }))
              dispatch({
                type: 'addTranscript',
                transcript: {
                  id: crypto.randomUUID(),
                  title: `Google Meet ${b.code}`,
                  date: new Date(b.sentAt).toLocaleString(),
                  fileName: `meet-${b.code}-${b.id.slice(0, 8)}.txt`,
                  uploadedAt: Date.now(),
                  lines,
                },
              })
              patch(b.id, { status: 'done', error: lines.length ? undefined : 'the call had no speech' })
            } else if (r.status !== b.status || r.error !== b.error) patch(b.id, { status: r.status, error: r.error })
          } catch (err) {
            patch(b.id, { error: (err as Error).message })
          }
        }
      } finally {
        busy = false
      }
    }
    void tick()
    const t = setInterval(tick, 3000)
    return () => clearInterval(t)
  }, [dispatch])
  return null
}
