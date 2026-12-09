import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Memo from '../Memo'
import { Icon } from '../icons'
import { LanguageSelect } from '../components'
import { useStore } from '../store'
import { SENTENCE_LANGUAGES, languageName } from '../lib/languages'
import type { Settings } from '../types'
import '../onboarding.css'

// The questionnaire behind Try it: one question per screen, answers saved to Settings at the end.
// To add a question, add a step: what Memo says, the question, its fields and when it can go on.

type Draft = Pick<Settings, 'target' | 'native'>

interface Step {
  memo: string
  title: string
  body: (draft: Draft, set: (d: Partial<Draft>) => void) => ReactNode
  /** Why the learner can't go on yet, or null. */
  blocker: (draft: Draft) => string | null
}

const STEPS: Step[] = [
  {
    memo: 'Hi, I’m Memo! I’ll listen to your meetings and help you find better ways to say things. First, a little about you.',
    title: 'Which languages do you speak?',
    body: (d, set) => (
      <div className="onb-fields">
        <label className="onb-field">
          <span>Language I want to improve</span>
          <LanguageSelect className="onb-select" value={d.target} onChange={(target) => set({ target })} />
        </label>
        <label className="onb-field">
          <span>My mother tongue</span>
          <LanguageSelect className="onb-select" value={d.native} onChange={(native) => set({ native })} />
        </label>
        {d.target !== 'en' && d.target !== d.native && (
          <p className="onb-note">
            <Icon name="bulb" size={16} />
            <span>BetterSaid finds phrases to improve in English for now. {languageName(d.target)} is on the way.</span>
          </p>
        )}
        {!SENTENCE_LANGUAGES.includes(d.native) && d.target !== d.native && (
          <p className="onb-note">
            <Icon name="bulb" size={16} />
            <span>
              Practice sentences come in Finnish and Russian for now. With {languageName(d.native)} you’ll fill in the
              missing phrase in {languageName(d.target)} sentences.
            </span>
          </p>
        )}
      </div>
    ),
    blocker: (d) => (d.target === d.native ? 'Pick two different languages.' : null),
  },
]

export default function Onboarding() {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const [i, setI] = useState(0)
  const [draft, setDraft] = useState<Draft>({ target: state.settings.target, native: state.settings.native })
  const step = STEPS[i]
  const last = i === STEPS.length - 1
  const blocker = step.blocker(draft)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (blocker) return
    if (!last) return setI(i + 1)
    dispatch({ type: 'completeOnboarding', settings: draft })
    navigate('/home')
  }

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

      <form className="onb-card" onSubmit={submit} key={i}>
        <div className="onb-progress" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1} aria-label="Questionnaire progress">
          <span style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
        </div>
        <p className="onb-count">
          Question {i + 1} of {STEPS.length}
        </p>

        <div className="onb-ask">
          <Memo mood="welcoming" size={92} title="" />
          <p className="onb-bubble">{step.memo}</p>
        </div>

        <h1>{step.title}</h1>
        {step.body(draft, (d) => setDraft((x) => ({ ...x, ...d })))}
        {blocker && (
          <p className="onb-error" role="alert">
            {blocker}
          </p>
        )}

        <div className="onb-actions">
          {i === 0 ? (
            <Link to="/" className="onb-back">
              Back
            </Link>
          ) : (
            <button type="button" className="onb-back" onClick={() => setI(i - 1)}>
              Back
            </button>
          )}
          <button type="submit" className="onb-next" disabled={!!blocker}>
            {last ? 'Start learning' : 'Continue'} <Icon name="arrow" size={18} />
          </button>
        </div>
      </form>
    </div>
  )
}
