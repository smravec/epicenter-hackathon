import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Memo from '../Memo'
import { Icon } from '../icons'
import { LanguageSelect } from '../components'
import { useStore } from '../store'
import { DAY_NAMES, UNIT_LABEL } from '../lib/schedule'
import { SENTENCE_LANGUAGES, languageName } from '../lib/languages'
import type { Connection, ConnectionSource, IntervalUnit, Settings } from '../types'
import { ASSISTANTS, ConnectDialog, GOOGLE, SourceBadge, sourceOf, type Source } from '../connect'
import '../onboarding.css'

// The questionnaire behind Try it: one question per screen, answers saved at the end.
// To add a question, add a step to STEPS: what Memo says, the question, and a component
// that renders the answer fields and the buttons (see StepProps).

type Draft = Pick<Settings, 'target' | 'native' | 'days' | 'time' | 'endTime' | 'popupEvery' | 'popupUnit' | 'perSession'> & { connection?: Connection; learner: string }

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
  {
    memo: 'In a meeting transcript everyone is listed by name. Tell me yours so I study only what you say.',
    title: 'What’s your name on Google Meet?',
    Body: SpeakerStep,
  },
  {
    memo: 'Last one! When should I pop up for a quick practice? A few phrases at a time works best.',
    title: 'Set your study schedule',
    Body: ScheduleStep,
  },
]

export default function Onboarding() {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const [i, setI] = useState(0)
  const { target, native, days, time, endTime, popupEvery, popupUnit, perSession } = state.settings
  const [draft, setDraft] = useState<Draft>({ target, native, days, time, endTime, popupEvery, popupUnit, perSession, connection: state.connections?.find((c) => c.source !== 'api'), learner: state.learner })
  const step = STEPS[i]
  const last = i === STEPS.length - 1

  const next = () => {
    if (!last) return setI(i + 1)
    const { connection, learner, ...settings } = draft
    if (learner.trim() !== state.learner) dispatch({ type: 'setLearner', learner: learner.trim() })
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

function ConnectStep({ draft, set, next, back, last }: StepProps) {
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
            Using another tool? You can connect it by API later in <strong>Integrations</strong>.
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
              {last ? 'Start learning' : 'Continue'} <Icon name="arrow" size={18} />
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

/* ---------- Question 3: the speaker to track ---------- */

function SpeakerStep({ draft, set, next, back, last }: StepProps) {
  const { speakers } = useStore()
  const name = draft.learner
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) next()
  }
  return (
    <form className="onb-fields" onSubmit={submit}>
      <label className="onb-field">
        <span>Your name as it shows in Google Meet</span>
        <input
          className="onb-select"
          value={name}
          onChange={(e) => set({ learner: e.target.value })}
          placeholder="e.g. Anna Virtanen"
          autoComplete="name"
          list={speakers.length ? 'onb-speakers' : undefined}
          autoFocus
        />
        {speakers.length > 0 && (
          <datalist id="onb-speakers">
            {speakers.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
      </label>
      <p className="onb-hint">
        <Icon name="bulb" size={15} />
        <span>Use the exact display name of your Google account. You can change it later in Settings, or per meeting.</span>
      </p>
      <div className="onb-actions">
        {back}
        <div className="onb-actions-right">
          <button type="button" className="onb-skip-step" onClick={next}>
            Skip this step
          </button>
          <button type="submit" className="onb-next" disabled={!name.trim()}>
            {last ? 'Start learning' : 'Continue'} <Icon name="arrow" size={18} />
          </button>
        </div>
      </div>
    </form>
  )
}

/* ---------- Question 4: study days, schedule, phrases per repetition ---------- */

const WEEK = [1, 2, 3, 4, 5, 6, 0] // Monday first; values are JS getDay() numbers
const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo)

function ScheduleStep({ draft: d, set, next, back, last }: StepProps) {
  const submit = (e: FormEvent) => {
    e.preventDefault()
    next()
  }
  return (
    <form className="onb-fields" onSubmit={submit}>
      <div className="onb-field">
        <span>Study days</span>
        <div className="onb-days" role="group" aria-label="Study days">
          {WEEK.map((day) => {
            const on = d.days.includes(day)
            return (
              <button
                key={day}
                type="button"
                className={on ? 'on' : ''}
                aria-pressed={on}
                onClick={() => set({ days: on ? d.days.filter((x) => x !== day) : [...d.days, day].sort((a, b) => a - b) })}
              >
                {DAY_NAMES[day]}
              </button>
            )
          })}
        </div>
      </div>
      <div className="onb-row">
        <label className="onb-field">
          <span>From</span>
          <input type="time" className="onb-select" value={d.time} onChange={(e) => e.target.value && set({ time: e.target.value })} />
        </label>
        <label className="onb-field">
          <span>To</span>
          <input type="time" className="onb-select" value={d.endTime} onChange={(e) => e.target.value && set({ endTime: e.target.value })} />
        </label>
      </div>
      <div className="onb-row">
        <div className="onb-field">
          <span>Pop-up every</span>
          <div className="onb-pair">
            <input
              type="number"
              className="onb-select"
              min={1}
              max={999}
              aria-label="Pop-up interval"
              value={d.popupEvery}
              onChange={(e) => set({ popupEvery: clamp(Math.round(e.target.valueAsNumber), 1, 999) })}
            />
            <select className="onb-select" aria-label="Interval units" value={d.popupUnit} onChange={(e) => set({ popupUnit: e.target.value as IntervalUnit })}>
              {(Object.keys(UNIT_LABEL) as IntervalUnit[]).map((u) => (
                <option key={u} value={u}>
                  {u === 'min' ? 'min' : UNIT_LABEL[u][1]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="onb-field">
          <span>Phrases per repetition</span>
          <input
            type="number"
            className="onb-select"
            min={1}
            max={50}
            value={d.perSession}
            onChange={(e) => set({ perSession: clamp(Math.round(e.target.valueAsNumber), 1, 50) })}
          />
        </label>
      </div>
      <p className="onb-hint">
        <Icon name="bulb" size={15} />
        <span>
          {d.days.length === 0 ? 'No days picked: Memo pops up every day. ' : ''}
          {d.endTime <= d.time ? 'The end is not after the start, so the window runs past midnight. ' : ''}
          You can change all of this later in Settings.
        </span>
      </p>
      <div className="onb-actions">
        {back}
        <button type="submit" className="onb-next">
          {last ? 'Start learning' : 'Continue'} <Icon name="arrow" size={18} />
        </button>
      </div>
    </form>
  )
}
