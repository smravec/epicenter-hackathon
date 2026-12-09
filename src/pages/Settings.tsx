import { useEffect, useState } from 'react'
import { useStore, useNow } from '../store'
import { PageHeader } from '../components'
import { DAY_NAMES, DEFAULT_SETTINGS, UNIT_LABEL, formatGap, nextPopup } from '../lib/schedule'
import { expectedGaps } from '../lib/model'
import { LanguageSelect } from '../components'
import { Link } from 'react-router-dom'
import { connectionLabel } from '../lib/connections'
import type { IntervalUnit, Settings as S } from '../types'

// Monday-first order for the day picker; values stay JS getDay() numbers.
const WEEK = [1, 2, 3, 4, 5, 6, 0]

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo)

export default function Settings() {
  const { state, dispatch, speakers } = useStore()
  const now = useNow(30_000)
  const s = state.settings
  const set = (settings: Partial<S>) => dispatch({ type: 'updateSettings', settings })
  // Typed freely; saved on Enter or when the field loses focus, so the analysis doesn't re-run on every keystroke.
  const [speakerDraft, setSpeakerDraft] = useState(state.learner)
  useEffect(() => setSpeakerDraft(state.learner), [state.learner])
  const commitSpeaker = () => {
    const name = speakerDraft.trim()
    if (name !== state.learner) dispatch({ type: 'setLearner', learner: name })
    else setSpeakerDraft(name)
  }
  const nextAt = nextPopup(now, s, state.practiceClosedAt ?? 0)
  const next = nextAt === null ? null : new Date(nextAt)
  const overnight = s.endTime <= s.time
  const ladder = expectedGaps(s)
  // How much each speaker talks across the uploaded calls, to tell similar names apart.
  const stats = (name: string) => {
    const calls = state.transcripts.filter((t) => t.lines.some((l) => l.speaker === name)).length
    const turns = state.transcripts.reduce((n, t) => n + t.lines.filter((l) => l.speaker === name).length, 0)
    return `${calls} call${calls === 1 ? '' : 's'}, ${turns} turn${turns === 1 ? '' : 's'}`
  }

  return (
    <>
      <PageHeader title="Settings" sub="Your languages and practice rhythm. Changes save automatically.">
        <button className="ghost" onClick={() => set(DEFAULT_SETTINGS)}>
          Restore defaults
        </button>
      </PageHeader>

      <section className="panel settings">
        <div className="field">
          <div className="label">
            <strong>Meetings</strong>
            <span className="muted small">Where BetterSaid hears your meetings. Demo: no real account is connected yet.</span>
          </div>
          <div className="inline">
            {state.connection ? (
              <>
                <span className="pill good">{connectionLabel(state.connection)} · connected</span>
                <Link to="/start">Change</Link>
                <button className="link danger" onClick={() => dispatch({ type: 'disconnect' })}>
                  Disconnect
                </button>
              </>
            ) : (
              <>
                <span className="pill">Not connected</span>
                <Link to="/start">Connect</Link>
              </>
            )}
          </div>
        </div>
        <div className="field">
          <div className="label">
            <strong>Default speaker to track</strong>
            <span className="muted small">The person whose speech the app analyzes for phrases to learn. Each call uses this name unless you pick another speaker for it on Calls.</span>
          </div>
          <div className="stack">
            <input
              id="learner"
              className="speaker-input"
              aria-label="Default speaker to track"
              placeholder="Name as it appears in the transcripts"
              value={speakerDraft}
              onChange={(e) => setSpeakerDraft(e.target.value)}
              onBlur={commitSpeaker}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitSpeaker()
                if (e.key === 'Escape') setSpeakerDraft(state.learner)
              }}
            />
            <span className="muted small">
              {!state.learner
                ? 'No speaker set yet.'
                : speakers.includes(state.learner)
                  ? `Found in ${stats(state.learner)}.`
                  : `“${state.learner}” doesn't speak in any uploaded call, so calls need a speaker picked on Calls.`}
              {speakers.length > 0 && ` Speakers in your calls: ${speakers.join(', ')}.`}
            </span>
          </div>
        </div>

        <div className="field">
          <div className="label">
            <strong>Status</strong>
            <span className="muted small">While paused, the practice pop-up doesn't open on schedule. You can still practise by hand.</span>
          </div>
          <div className="segmented" role="radiogroup" aria-label="Study status">
            {([false, true] as const).map((paused) => (
              <button key={String(paused)} role="radio" aria-checked={s.paused === paused} className={s.paused === paused ? 'on' : ''} onClick={() => set({ paused })}>
                {paused ? 'Paused' : 'Active'}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <div className="label">
            <strong>Languages</strong>
            <span className="muted small">Practice sentences appear in your mother tongue; you answer aloud in the language you're learning.</span>
          </div>
          <div className="inline">
            <label className="stacked">
              <span className="muted small">Language to learn</span>
              <LanguageSelect value={s.target} onChange={(target) => set({ target })} />
            </label>
            <label className="stacked">
              <span className="muted small">Mother tongue</span>
              <LanguageSelect value={s.native} onChange={(native) => set({ native })} />
            </label>
          </div>
        </div>

        <div className="field">
          <div className="label">
            <strong>Study days</strong>
            <span className="muted small">Repetitions due on a day off move to the next study day.</span>
          </div>
          <div className="days" role="group" aria-label="Study days">
            {WEEK.map((d) => {
              const on = s.days.includes(d)
              return (
                <button
                  key={d}
                  className={on ? 'day on' : 'day'}
                  aria-pressed={on}
                  onClick={() => set({ days: on ? s.days.filter((x) => x !== d) : [...s.days, d].sort((a, b) => a - b) })}
                >
                  {DAY_NAMES[d]}
                </button>
              )
            })}
          </div>
        </div>

        <div className="field">
          <div className="label">
            <strong>Study schedule</strong>
            <span className="muted small">
              On study days the practice pop-up opens every set interval within these hours, whenever something is due or new phrases are waiting.
              {overnight && ' The end is not after the start, so the window runs past midnight.'}
            </span>
          </div>
          <div className="inline">
            <label className="stacked">
              <span className="muted small">From</span>
              <input type="time" className="short" value={s.time} onChange={(e) => e.target.value && set({ time: e.target.value })} />
            </label>
            <label className="stacked">
              <span className="muted small">To</span>
              <input type="time" className="short" value={s.endTime} onChange={(e) => e.target.value && set({ endTime: e.target.value })} />
            </label>
            <label className="stacked">
              <span className="muted small">Pop-up every</span>
              <input type="number" className="tiny" min={1} max={999} value={s.popupEvery} onChange={(e) => set({ popupEvery: clamp(Math.round(e.target.valueAsNumber), 1, 999) })} />
            </label>
            <label className="stacked">
              <span className="muted small">Units</span>
              <select className="auto" value={s.popupUnit} onChange={(e) => set({ popupUnit: e.target.value as IntervalUnit })}>
                {(Object.keys(UNIT_LABEL) as IntervalUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABEL[u][1]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="field">
          <div className="label">
            <strong>Repetition interval</strong>
            <span className="muted small">How long a new phrase stays fresh (its first half-life). The memory model stretches it after right answers and shrinks it after misses.</span>
          </div>
          <div className="inline">
            <label className="stacked">
              <span className="muted small">Units</span>
              <select className="auto" value={s.unit} onChange={(e) => set({ unit: e.target.value as IntervalUnit })}>
                {(Object.keys(UNIT_LABEL) as IntervalUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABEL[u][1]}
                  </option>
                ))}
              </select>
            </label>
            <label className="stacked">
              <span className="muted small">Value</span>
              <input type="number" className="tiny" min={1} max={999} value={s.firstInterval} onChange={(e) => set({ firstInterval: clamp(e.target.valueAsNumber, 1, 999) })} />
            </label>
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="steps">
            <strong>Correct answers to learn</strong>
            <span className="muted small">A phrase is learnt once every word's half-life is as long as this many clean right answers would make it.</span>
          </label>
          <input id="steps" type="number" className="tiny" min={2} max={12} value={s.steps} onChange={(e) => set({ steps: clamp(Math.round(e.target.valueAsNumber), 2, 12) })} />
        </div>

        <div className="field">
          <label className="label" htmlFor="per">
            <strong>Phrases per repetition</strong>
            <span className="muted small">How many due phrases one session takes; the rest wait for the next one.</span>
          </label>
          <input
            id="per"
            type="number"
            className="tiny"
            min={1}
            max={50}
            value={s.perSession}
            onChange={(e) => set({ perSession: clamp(Math.round(e.target.valueAsNumber), 1, 50) })}
          />
        </div>
      </section>

      <section className="panel preview">
        <h3>Your schedule</h3>
        <p>
          {s.paused ? (
            <>
              <strong>Paused.</strong> No pop-ups until you switch back to Active.
            </>
          ) : next ? (
            <>
              Next pop-up <strong>{next.toLocaleString(undefined, { weekday: 'long', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong>,{' '}
              then every <strong>{s.popupEvery} {UNIT_LABEL[s.popupUnit][s.popupEvery === 1 ? 0 : 1]}</strong> until {s.endTime}, up to <strong>{s.perSession}</strong> phrase{s.perSession === 1 ? '' : 's'} each time.
            </>
          ) : (
            'No study days selected: repetitions follow the intervals alone.'
          )}
        </p>
        <ol className="steps">
          <li>new</li>
          {ladder.map((g, i) => (
            <li key={i}>{formatGap(g)}</li>
          ))}
          <li className="done">learnt</li>
        </ol>
      </section>
    </>
  )
}
