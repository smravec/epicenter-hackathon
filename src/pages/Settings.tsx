import { useStore } from '../store'
import { PageHeader } from '../components'
import { DAY_NAMES, DEFAULT_SETTINGS, UNIT_LABEL } from '../lib/schedule'
import { LanguageSelect } from '../components'
import { Link } from 'react-router-dom'
import { connectionLabel } from '../lib/connections'
import type { IntervalUnit, Settings as S } from '../types'

// Monday-first order for the day picker; values stay JS getDay() numbers.
const WEEK = [1, 2, 3, 4, 5, 6, 0]

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo)

export default function Settings() {
  const { state, dispatch } = useStore()
  const s = state.settings
  const set = (settings: Partial<S>) => dispatch({ type: 'updateSettings', settings })
  const overnight = s.endTime <= s.time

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
            <span className="muted small">Where BetterSaid hears your meetings.</span>
          </div>
          <div className="inline">
            {state.connections?.length ? (
              state.connections.map((c) => (
                <span key={c.source} className="pill good">
                  {connectionLabel(c)}
                </span>
              ))
            ) : (
              <span className="pill">Nothing connected</span>
            )}
            <Link to="/integrations">Manage integrations</Link>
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

    </>
  )
}
