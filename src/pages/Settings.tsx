import { useStore, useNow } from '../store'
import { PageHeader } from '../components'
import { DAY_NAMES, DEFAULT_SETTINGS, UNIT_LABEL, formatGap, gaps, nextSession } from '../lib/schedule'
import type { IntervalUnit, Settings as S } from '../types'

// Monday-first order for the day picker; values stay JS getDay() numbers.
const WEEK = [1, 2, 3, 4, 5, 6, 0]

const PRESETS: [string, string, Partial<S>][] = [
  ['Demo', 'minutes, fits one evening', { firstInterval: 1, unit: 'min', growth: 2.5, steps: 5 }],
  ['Everyday', '1 → 2.5 → 6 → 16 days', { firstInterval: 1, unit: 'day', growth: 2.5, steps: 5 }],
]

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo)

export default function Settings() {
  const { state, dispatch } = useStore()
  const now = useNow(30_000)
  const s = state.settings
  const set = (settings: Partial<S>) => dispatch({ type: 'updateSettings', settings })
  const next = nextSession(now, s)
  const ladder = gaps(s)

  return (
    <>
      <PageHeader title="Settings" sub="Your study schedule. Changes save automatically and apply from the next answer you give.">
        <button className="ghost" onClick={() => set(DEFAULT_SETTINGS)}>
          Restore defaults
        </button>
      </PageHeader>

      <section className="panel settings">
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
          <label className="label" htmlFor="time">
            <strong>Session time</strong>
            <span className="muted small">When your study session starts on study days.</span>
          </label>
          <input id="time" type="time" className="short" value={s.time} onChange={(e) => e.target.value && set({ time: e.target.value })} />
        </div>

        <div className="field">
          <div className="label">
            <strong>Repetition interval</strong>
            <span className="muted small">The gap grows after every correct answer; a miss brings the phrase back within a minute.</span>
          </div>
          <div className="stack">
            <div className="inline">
              <span>First repeat after</span>
              <input
                type="number"
                className="tiny"
                min={1}
                max={999}
                value={s.firstInterval}
                onChange={(e) => set({ firstInterval: clamp(e.target.valueAsNumber, 1, 999) })}
                aria-label="First interval"
              />
              <select className="auto" value={s.unit} onChange={(e) => set({ unit: e.target.value as IntervalUnit })} aria-label="Interval unit">
                {(Object.keys(UNIT_LABEL) as IntervalUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABEL[u][s.firstInterval === 1 ? 0 : 1]}
                  </option>
                ))}
              </select>
              <span>· each next gap ×</span>
              <input
                type="number"
                className="tiny"
                min={1}
                max={10}
                step={0.5}
                value={s.growth}
                onChange={(e) => set({ growth: clamp(e.target.valueAsNumber, 1, 10) })}
                aria-label="Growth factor"
              />
            </div>
            <div className="inline">
              <span>Learnt after</span>
              <input
                type="number"
                className="tiny"
                min={2}
                max={12}
                value={s.steps}
                onChange={(e) => set({ steps: clamp(Math.round(e.target.valueAsNumber), 2, 12) })}
                aria-label="Correct answers to learn"
              />
              <span>correct answers in a row</span>
            </div>
            <div className="presets">
              {PRESETS.map(([name, hint, p]) => (
                <button key={name} className="ghost" onClick={() => set(p)} title={hint}>
                  {name} <span className="muted small">{hint}</span>
                </button>
              ))}
            </div>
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

      <section className="panel preview">
        <h3>Your schedule</h3>
        <p>
          {next ? (
            <>
              Next session <strong>{next.toLocaleString(undefined, { weekday: 'long', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong>,{' '}
              up to <strong>{s.perSession}</strong> phrase{s.perSession === 1 ? '' : 's'}.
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
