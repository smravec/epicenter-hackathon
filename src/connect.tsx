import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import Memo from './Memo'
import { Icon, type IconName } from './icons'
import { SOURCE_NAMES } from './lib/connections'
import type { ConnectionSource } from './types'
import './onboarding.css'

// Where meetings come from, and the demo consent dialog for connecting one.
// Used by the questionnaire (question 2) and by Settings (Meetings).

export interface Source {
  id: ConnectionSource
  name: string
  blurb: string
  icon?: IconName
}

export const GOOGLE: Source = { id: 'google', name: SOURCE_NAMES.google, blurb: 'Memo joins the Google Meet calls on your calendar and listens to you.', icon: 'calendar' }
export const ASSISTANTS: Source[] = [
  { id: 'readai', name: SOURCE_NAMES.readai, blurb: 'Import your Read AI meeting transcripts.' },
  { id: 'fireflies', name: SOURCE_NAMES.fireflies, blurb: 'Import your Fireflies meeting transcripts.' },
  { id: 'granola', name: SOURCE_NAMES.granola, blurb: 'Import your Granola meeting notes.' },
  { id: 'otter', name: SOURCE_NAMES.otter, blurb: 'Import your Otter meeting transcripts.' },
]
export const API: Source = { id: 'api', name: SOURCE_NAMES.api, blurb: 'Send transcripts from any other tool with an API key.', icon: 'code' }
const SOURCES = [GOOGLE, ...ASSISTANTS, API]
export const sourceOf = (id: ConnectionSource) => SOURCES.find((s) => s.id === id)!

export const API_ENDPOINT = 'https://bettersaid.app/api/v1/transcripts'
export const newApiKey = () => `bs_demo_${Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')}`

export function SourceBadge({ source }: { source: Source }) {
  return <span className={`onb-badge src-${source.id}`}>{source.icon ? <Icon name={source.icon} size={18} /> : source.name[0]}</span>
}


// What each connection would allow. Shown before "Allow", like a real consent screen,
// but in BetterSaid's own style: this demo never shows or imitates another company's sign-in page.
const SCOPES: Record<ConnectionSource, [string, string][]> = {
  google: [
    ['See your calendar events, read-only', 'so Memo knows when your meetings start'],
    ['Join your Google Meet calls as “Memo”', 'you admit Memo like any guest, and it listens only to your own speech'],
  ],
  readai: [['Read your Read AI meeting transcripts', 'to find phrases worth improving']],
  fireflies: [['Read your Fireflies meeting transcripts', 'to find phrases worth improving']],
  granola: [['Read your Granola meeting notes and transcripts', 'to find phrases worth improving']],
  otter: [['Read your Otter meeting transcripts', 'to find phrases worth improving']],
  api: [],
}

export function ConnectDialog({ source, onCancel, onConnected }: { source: Source; onCancel: () => void; onConnected: (tool?: string, key?: string) => void }) {
  const isApi = source.id === 'api'
  const [busy, setBusy] = useState(false)
  const [tool, setTool] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const key = useMemo(newApiKey, [])
  const endpoint = API_ENDPOINT

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  const allow = () => {
    setBusy(true)
    setTimeout(() => onConnected(tool.trim() || undefined, isApi ? key : undefined), 1100)
  }
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopied(text)
  }

  // Rendered on <body>: the card's entrance animation would otherwise trap the fixed overlay inside the card.
  return createPortal(
    <div className="onb-overlay" onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}>
      <div className="onb-dialog" role="dialog" aria-modal="true" aria-label={isApi ? 'Set up the API' : `Connect ${source.name}`}>
        <div className="onb-dialog-head">
          <span className="onb-dialog-logos" aria-hidden="true">
            <Memo mood="welcoming" size={40} title="" />
            <Icon name="arrow" size={16} />
            <SourceBadge source={source} />
          </span>
          <h2>{isApi ? 'Connect another tool by API' : `Connect ${source.name}`}</h2>
        </div>

        {isApi ? (
          <>
            <label className="onb-field">
              <span>Which tool do you use?</span>
              <input value={tool} onChange={(e) => setTool(e.target.value)} placeholder="e.g. Fathom, tl;dv, Zoom" autoFocus />
            </label>
            <p className="muted small">Send each meeting transcript to this endpoint with your key. BetterSaid picks out your speech and builds your study plan from it.</p>
            {[
              ['Endpoint', `POST ${endpoint}`],
              ['API key', key],
            ].map(([label, value]) => (
              <div className="onb-code" key={label}>
                <span className="muted small">{label}</span>
                <code>{value}</code>
                <button type="button" className="icon-btn" onClick={() => copy(value)} aria-label={`Copy ${label}`}>
                  <Icon name={copied === value ? 'check' : 'copy'} size={16} />
                </button>
              </div>
            ))}
          </>
        ) : (
          <>
            <p>BetterSaid will be able to:</p>
            <ul className="onb-scopes">
              {SCOPES[source.id].map(([what, why]) => (
                <li key={what}>
                  <Icon name="check" size={16} />
                  <span>
                    <strong>{what}</strong>
                    <span className="muted small">{why}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="muted small">You can disconnect at any time in Settings.</p>
          </>
        )}

        <p className="onb-demo">
          <Icon name="bulb" size={15} />
          <span>
            {isApi
              ? 'Demo: the transcripts API isn’t live yet, so this key doesn’t work anywhere.'
              : `Demo: in the real app you’d sign in to your ${source.id === 'google' ? 'Google' : source.name} account here. Nothing is shared now.`}
          </span>
        </p>

        <div className="onb-actions">
          <button type="button" className="onb-back" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="onb-next" onClick={allow} disabled={busy}>
            {busy ? (
              <>
                <span className="spinner" /> Connecting…
              </>
            ) : isApi ? (
              'Done'
            ) : (
              'Allow access'
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
