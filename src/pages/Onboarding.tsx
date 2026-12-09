import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import Memo from '../Memo'
import { Icon, type IconName } from '../icons'
import { LanguageSelect } from '../components'
import { useStore } from '../store'
import { SENTENCE_LANGUAGES, languageName } from '../lib/languages'
import type { Connection, ConnectionSource, Settings } from '../types'
import { SOURCE_NAMES } from '../lib/connections'
import '../onboarding.css'

// The questionnaire behind Try it: one question per screen, answers saved at the end.
// To add a question, add a step to STEPS: what Memo says, the question, and a component
// that renders the answer fields and the buttons (see StepProps).

type Draft = Pick<Settings, 'target' | 'native'> & { connection?: Connection }

interface StepProps {
  draft: Draft
  set: (d: Partial<Draft>) => void
  next: () => void
  back: ReactNode
  last: boolean
}

const STEPS: { memo: string; title: string; Body: (p: StepProps) => ReactNode }[] = [
  {
    memo: 'Hi, I’m Memo! I’ll listen to your meetings and help you find better ways to say things. First, a little about you.',
    title: 'Which languages do you speak?',
    Body: LanguagesStep,
  },
  {
    memo: 'Now let me hear your meetings. Connect your calendar and I’ll join your calls, or connect the AI note-taker you already use.',
    title: 'How should Memo hear your meetings?',
    Body: ConnectStep,
  },
]

export default function Onboarding() {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const [i, setI] = useState(0)
  const [draft, setDraft] = useState<Draft>({ target: state.settings.target, native: state.settings.native, connection: state.connection })
  const step = STEPS[i]
  const last = i === STEPS.length - 1

  const next = () => {
    if (!last) return setI(i + 1)
    const { connection, ...settings } = draft
    dispatch({ type: 'completeOnboarding', settings, connection })
    navigate('/home')
  }
  const back =
    i === 0 ? (
      <Link to="/" className="onb-back">
        Back
      </Link>
    ) : (
      <button type="button" className="onb-back" onClick={() => setI(i - 1)}>
        Back
      </button>
    )

  return (
    <div className="onb">
      <header className="onb-top">
        <Link to="/" className="landing-brand" aria-label="BetterSaid: back to the start page">
          <Memo mood="welcoming" size={44} title="" />
          <span>BetterSaid</span>
        </Link>
        {state.onboardedAt && (
          <Link to="/home" className="onb-skip">
            Skip to dashboard
          </Link>
        )}
      </header>

      <div className="onb-card" key={i}>
        <div className="onb-progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1} aria-label="Questionnaire progress">
          <span style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
        </div>
        <p className="onb-count">
          Question {i + 1} of {STEPS.length}
        </p>

        <div className="onb-ask">
          <Memo mood={i === 0 ? 'welcoming' : 'listening'} size={92} title="" />
          <p className="onb-bubble">{step.memo}</p>
        </div>

        <h1>{step.title}</h1>
        <step.Body draft={draft} set={(d) => setDraft((x) => ({ ...x, ...d }))} next={next} back={back} last={last} />
      </div>
    </div>
  )
}

/* ---------- Question 1: languages ---------- */

function LanguagesStep({ draft: d, set, next, back, last }: StepProps) {
  const blocker = d.target === d.native ? 'Pick two different languages.' : null
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!blocker) next()
  }
  return (
    <form className="onb-fields" onSubmit={submit}>
      <label className="onb-field">
        <span>Language I want to improve</span>
        <LanguageSelect className="onb-select" value={d.target} onChange={(target) => set({ target })} />
      </label>
      <label className="onb-field">
        <span>My mother tongue</span>
        <LanguageSelect className="onb-select" value={d.native} onChange={(native) => set({ native })} />
      </label>
      {d.target !== 'en' && !blocker && (
        <p className="onb-note">
          <Icon name="bulb" size={16} />
          <span>BetterSaid finds phrases to improve in English for now. {languageName(d.target)} is on the way.</span>
        </p>
      )}
      {!SENTENCE_LANGUAGES.includes(d.native) && !blocker && (
        <p className="onb-note">
          <Icon name="bulb" size={16} />
          <span>
            Practice sentences come in Finnish and Russian for now. With {languageName(d.native)} you’ll fill in the missing
            phrase in {languageName(d.target)} sentences.
          </span>
        </p>
      )}
      {blocker && (
        <p className="onb-error" role="alert">
          {blocker}
        </p>
      )}
      <div className="onb-actions">
        {back}
        <button type="submit" className="onb-next" disabled={!!blocker}>
          {last ? 'Start learning' : 'Continue'} <Icon name="arrow" size={18} />
        </button>
      </div>
    </form>
  )
}

/* ---------- Question 2: where meetings come from ---------- */

interface Source {
  id: ConnectionSource
  name: string
  blurb: string
  icon?: IconName
}

const GOOGLE: Source = { id: 'google', name: SOURCE_NAMES.google, blurb: 'Memo joins the Google Meet calls on your calendar and listens to you.', icon: 'calendar' }
const ASSISTANTS: Source[] = [
  { id: 'readai', name: SOURCE_NAMES.readai, blurb: 'Import your Read AI meeting transcripts.' },
  { id: 'fireflies', name: SOURCE_NAMES.fireflies, blurb: 'Import your Fireflies meeting transcripts.' },
  { id: 'granola', name: SOURCE_NAMES.granola, blurb: 'Import your Granola meeting notes.' },
  { id: 'otter', name: SOURCE_NAMES.otter, blurb: 'Import your Otter meeting transcripts.' },
]
const API: Source = { id: 'api', name: SOURCE_NAMES.api, blurb: 'Send transcripts from any other tool with an API key.', icon: 'code' }
const SOURCES = [GOOGLE, ...ASSISTANTS, API]
const sourceOf = (id: ConnectionSource) => SOURCES.find((s) => s.id === id)!

function SourceBadge({ source }: { source: Source }) {
  return <span className={`onb-badge src-${source.id}`}>{source.icon ? <Icon name={source.icon} size={18} /> : source.name[0]}</span>
}

function ConnectStep({ draft, set, next, back }: StepProps) {
  const connected = draft.connection
  const [choice, setChoice] = useState<ConnectionSource>(connected?.source ?? 'google')
  const [dialog, setDialog] = useState<Source | null>(null)
  const chosen = sourceOf(choice)

  const option = (s: Source, recommended = false) => (
    <label key={s.id} className={`onb-option ${choice === s.id ? 'is-on' : ''} ${s.id === 'google' ? 'wide' : ''}`}>
      <input
        type="radio"
        name="source"
        value={s.id}
        checked={choice === s.id}
        onChange={() => {
          setChoice(s.id)
          if (connected && connected.source !== s.id) set({ connection: undefined })
        }}
      />
      <SourceBadge source={s} />
      <span className="onb-option-text">
        <strong>
          {s.name}
          {recommended && <span className="pill accent">Recommended</span>}
        </strong>
        <span className="muted small">{s.blurb}</span>
      </span>
      {connected?.source === s.id && (
        <span className="onb-connected">
          <Icon name="check" size={14} /> Connected
        </span>
      )}
    </label>
  )

  return (
    <div className="onb-fields">
      <div className="onb-options" role="radiogroup" aria-label="Where your meetings come from">
        {option(GOOGLE, true)}
        <p className="onb-group">Or connect the AI note-taker you already use</p>
        <div className="onb-grid">{ASSISTANTS.map((s) => option(s))}</div>
        {option(API)}
      </div>

      {connected && (
        <p className="onb-done" role="status">
          <Icon name="check" size={16} />
          <span>
            {connected.source === 'api' ? `API key ready${connected.tool ? ` for ${connected.tool}` : ''}` : `${sourceOf(connected.source).name} connected`}.
            {' '}Demo connection: nothing was shared.
          </span>
        </p>
      )}

      <div className="onb-actions">
        {back}
        <div className="onb-actions-right">
          <button
            type="button"
            className="onb-skip-step"
            onClick={next}
            title="Go on without connecting anything now; a connection made earlier stays"
          >
            Skip this step
          </button>
          {connected?.source === choice ? (
            <button type="button" className="onb-next" onClick={next}>
              Start learning <Icon name="arrow" size={18} />
            </button>
          ) : (
            <button type="button" className="onb-next" onClick={() => setDialog(chosen)}>
              {choice === 'api' ? 'Set up the API' : `Connect ${chosen.name}`} <Icon name="arrow" size={18} />
            </button>
          )}
        </div>
      </div>

      {dialog && (
        <ConnectDialog
          source={dialog}
          onCancel={() => setDialog(null)}
          onConnected={(tool) => {
            set({ connection: { source: dialog.id, connectedAt: Date.now(), demo: true, tool } })
            setDialog(null)
          }}
        />
      )}
    </div>
  )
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

function ConnectDialog({ source, onCancel, onConnected }: { source: Source; onCancel: () => void; onConnected: (tool?: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [tool, setTool] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const key = useMemo(() => `bs_demo_${Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')}`, [])
  const endpoint = 'https://bettersaid.app/api/v1/transcripts'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  const allow = () => {
    setBusy(true)
    setTimeout(() => onConnected(tool.trim() || undefined), 1100)
  }
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {})
    setCopied(text)
  }
  const isApi = source.id === 'api'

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
