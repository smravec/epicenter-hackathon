// Minimal Meeting BaaS v2 client (https://docs.meetingbaas.com/api-v2).

export type BotStatus = { bot_id: string; status: string; transcription_status?: string | null; updated_at?: string }
export type BotDetails = { status: string; transcription: string | null; error_code?: string | null; error_message?: string | null }
export type Utterance = { text: string; start: number; end: number; speaker: string | null }
export type TranscriptJson = { result: { utterances: Utterance[] } }

export function apiKey(): string {
  const key = process.env.MEETINGBAAS_API_KEY
  if (!key) throw new Error('Missing MEETINGBAAS_API_KEY. Put it in google-meets-bot/.env (see google-meets-bot/README.md).')
  return key
}
const base = 'https://api.meetingbaas.com/v2'

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(base + path, {
    method,
    headers: { 'x-meeting-baas-api-key': apiKey(), 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`Meeting BaaS ${method} ${path} → ${res.status}: ${text.slice(0, 500)}`)
  const json = text ? JSON.parse(text) : {}
  return (json.data ?? json) as T
}

// The bot's picture in the call: Memo the elephant (public/memo-avatar.png, served by GitHub).
// Meeting BaaS needs a public HTTPS image URL; MEETINGBAAS_BOT_IMAGE overrides it.
const BOT_IMAGE = process.env.MEETINGBAAS_BOT_IMAGE || 'https://raw.githubusercontent.com/smravec/epicenter-hackathon/main/public/memo-avatar.png'

export async function createBot(meetingUrl: string, botName: string, transcribe = true): Promise<string> {
  const data = await call<{ bot_id: string }>('POST', '/bots', {
    meeting_url: meetingUrl,
    bot_name: botName,
    bot_image: BOT_IMAGE,
    recording_mode: 'audio_only',
    transcription_enabled: transcribe,
    ...(transcribe ? { transcription_config: { provider: 'gladia' } } : {}),
  })
  return data.bot_id
}

export const getStatus = (id: string) => call<BotStatus>('GET', `/bots/${id}/status`)
export const getBot = (id: string) => call<BotDetails>('GET', `/bots/${id}`)
export const leave = (id: string) => call<unknown>('POST', `/bots/${id}/leave`, {})

export async function downloadTranscript(url: string): Promise<Utterance[]> {
  const res = await fetch(url) // presigned URL, no auth header
  if (!res.ok) throw new Error(`Transcript download failed: ${res.status} ${await res.text()}`)
  const json = (await res.json()) as TranscriptJson
  return json.result?.utterances ?? []
}
