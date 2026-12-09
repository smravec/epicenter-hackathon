import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Memo from '../Memo'
import { Icon } from '../icons'
import { LanguageSelect } from '../components'
import { useStore } from '../store'
import { SENTENCE_LANGUAGES, languageName } from '../lib/languages'
import type { Connection, ConnectionSource, Settings } from '../types'
import { ASSISTANTS, ConnectDialog, GOOGLE, SourceBadge, sourceOf, type Source } from '../connect'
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

function ConnectStep({ draft, set, next, back }: StepProps) {
  const connected = draft.connection
  const [choice, setChoice] = useState<ConnectionSource>(connected && connected.source !== 'api' ? connected.source : 'google')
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
      </div>

      {!connected && (
        <p className="onb-hint">
          <Icon name="code" size={15} />
          <span>
            Using another tool? You can connect it by API later in <strong>Settings</strong>.
          </span>
        </p>
      )}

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
              Connect {chosen.name} <Icon name="arrow" size={18} />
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
