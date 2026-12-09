import { useMemo, useState } from 'react'
import { useNow, useStore } from '../store'
import { Empty, PageHeader, Quote, dateTime } from '../components'
import { journey, kindOf } from '../lib/journey'
import { PERIODS, buckets, periodDays, sampleHistory, total, type Day, type Period } from '../lib/progressData'
import { BarChart, HBars, LineChart, SERIES } from '../charts'

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
import Memo from '../Memo'

export default function Learnt() {
  const { state, dispatch } = useStore()
  const items = state.phrases.filter((p) => p.status === 'learnt').sort((a, b) => (b.learntAt ?? 0) - (a.learntAt ?? 0))
  const title = (id: string) => state.transcripts.find((t) => t.id === id)?.title ?? 'Removed meeting'
  const now = useNow()
  const [period, setPeriod] = useState<Period>('month')
  const history = useMemo(() => sampleHistory(state, now), [state, Math.floor(now / 86_400_000)]) // eslint-disable-line react-hooks/exhaustive-deps
  const { current, previous } = periodDays(history, period)
  const bk = buckets(current, period)
  const label = PERIODS.find((p) => p.id === period)!.label.toLowerCase()

  // Vocabulary size over the whole history, so the line shows where this period started.
  const start = 14
  let running = start
  const vocabAt = new Map<Day, number>()
  for (const d of history) {
    running += d.learnt + d.used
    vocabAt.set(d, running)
  }

  const kpis: { label: string; value: string; now: number; before: number; unit?: string; goodWhenDown?: boolean }[] = [
    { label: 'Expressions learnt', value: String(total(current, 'learnt') + total(current, 'used')), now: total(current, 'learnt') + total(current, 'used'), before: total(previous, 'learnt') + total(previous, 'used') },
    { label: 'Used in meetings', value: String(total(current, 'used')), now: total(current, 'used'), before: total(previous, 'used') },
    { label: 'Practice answers', value: String(total(current, 'answers')), now: total(current, 'answers'), before: total(previous, 'answers') },
    {
      label: 'Answers right',
      value: `${pct(total(current, 'right'), total(current, 'answers'))}%`,
      now: pct(total(current, 'right'), total(current, 'answers')),
      before: pct(total(previous, 'right'), total(previous, 'answers')),
      unit: 'pts',
    },
    { label: 'Minutes practised', value: String(total(current, 'minutes')), now: total(current, 'minutes'), before: total(previous, 'minutes') },
    {
      label: 'Weak spots per meeting',
      value: (total(current, 'weakSpots') / Math.max(1, total(current, 'meetings'))).toFixed(1),
      now: total(current, 'weakSpots') / Math.max(1, total(current, 'meetings')),
      before: total(previous, 'weakSpots') / Math.max(1, total(previous, 'meetings')),
      goodWhenDown: true,
    },
  ]

  // Where the words come from: the kinds of improvement among your expressions, scaled to the period.
  const kinds = new Map<string, number>()
  for (const p of state.phrases) if (p.status !== 'rejected') kinds.set(kindOf(p), (kinds.get(kindOf(p)) ?? 0) + 1)
  const learntInPeriod = kpis[0].now
  const totalKinds = [...kinds.values()].reduce((a, b) => a + b, 0) || 1
  const kindRows = [...kinds.entries()].map(([k, n]) => ({ label: k, value: Math.max(1, Math.round((n / totalKinds) * learntInPeriod)) })).sort((a, b) => b.value - a.value)

  // When you practise: answers per weekday in the period.
  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => ({
    label: d,
    value: current.filter((x) => (x.date.getDay() + 6) % 7 === i).reduce((a, x) => a + x.answers, 0),
  }))

  const j = journey(state)
  const funnel = [
    { label: 'Noticed in meetings', value: state.phrases.length + 3 * learntInPeriod },
    { label: 'Started practising', value: j.active.length + j.learnt.length + 2 * learntInPeriod },
    { label: 'Learnt', value: kpis[0].now + j.learnt.length },
    { label: 'Used in a meeting', value: kpis[1].now + j.usedInCalls.length },
  ]

  return (
    <>
      <PageHeader title="Progress" />

      <div className="progress-toolbar">
        <Memo mood="celebrating" size={64} />
        <div className="period-switch" role="tablist" aria-label="Period">
          {PERIODS.map((p) => (
            <button key={p.id} role="tab" aria-selected={period === p.id} className={period === p.id ? 'on' : ''} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <span className="muted small">
          {fmt(current[0].date)} – {fmt(current.at(-1)!.date)} · compared with the {label} before · sample history
        </span>
      </div>

      <section className="kpi-grid">
        {kpis.map((k) => {
          const diff = k.now - k.before
          const better = k.goodWhenDown ? diff < 0 : diff > 0
          const shown = k.unit === 'pts' ? `${Math.abs(Math.round(diff))} pts` : k.goodWhenDown ? Math.abs(diff).toFixed(1) : k.before ? `${Math.abs(Math.round((diff / k.before) * 100))}%` : String(Math.abs(diff))
          return (
            <div key={k.label} className="kpi">
              <span className="kpi-label">{k.label}</span>
              <span className="kpi-value">{k.value}</span>
              {Math.abs(diff) >= 0.05 && (
                <span className={`kpi-delta ${better ? 'up' : 'down'}`}>
                  {diff > 0 ? '▲' : '▼'} {shown}
                </span>
              )}
            </div>
          )
        })}
      </section>

      <section className="chart-grid-2">
        <div className="panel chart-card wide">
          <h3>Expressions learnt</h3>
          <p className="muted small">Per {period === 'year' ? 'month' : period === 'quarter' ? 'week' : 'day'}: practised until they stuck, or used straight away in a real meeting</p>
          <BarChart
            unit="expressions"
            series={[
              { name: 'Learnt in practice', color: SERIES.primary },
              { name: 'Used in a meeting', color: SERIES.secondary },
            ]}
            data={bk.map((b) => ({ label: b.label, title: b.title, values: [total(b.days, 'learnt'), total(b.days, 'used')] }))}
          />
        </div>

        <div className="panel chart-card">
          <h3>Your active vocabulary</h3>
          <p className="muted small">Expressions you can use, in total</p>
          <LineChart data={bk.map((b) => ({ label: b.label, title: b.title, value: vocabAt.get(b.days.at(-1)!)! }))} />
        </div>

        <div className="panel chart-card">
          <h3>Practice answers</h3>
          <p className="muted small">How much you practised</p>
          <BarChart unit="answers" series={[{ name: 'Answers', color: SERIES.primary }]} data={bk.map((b) => ({ label: b.label, title: b.title, values: [total(b.days, 'answers')] }))} />
        </div>

        <div className="panel chart-card">
          <h3>Answers right</h3>
          <p className="muted small">Share of practice answers you got right</p>
          <LineChart
            min={50}
            format={(v) => `${v}%`}
            data={bk.filter((b) => total(b.days, 'answers') > 0).map((b) => ({ label: b.label, title: b.title, value: pct(total(b.days, 'right'), total(b.days, 'answers')) }))}
          />
        </div>

        <div className="panel chart-card">
          <h3>Weak spots per meeting</h3>
          <p className="muted small">Places Memo heard a weaker wording. Lower is better</p>
          <LineChart
            min={0}
            format={(v) => String(v)}
            data={bk.filter((b) => total(b.days, 'meetings') > 0).map((b) => ({ label: b.label, title: b.title, value: Math.round((total(b.days, 'weakSpots') / total(b.days, 'meetings')) * 10) / 10 }))}
          />
        </div>

        <div className="panel chart-card">
          <h3>Your journey this {label}</h3>
          <p className="muted small">From noticed in a meeting to yours</p>
          <HBars rows={funnel} unit="expressions" />
        </div>

        <div className="panel chart-card">
          <h3>Kinds of improvement</h3>
          <p className="muted small">What the expressions you learnt fix</p>
          <HBars rows={kindRows} unit="expressions" />
        </div>

        <div className="panel chart-card wide">
          <h3>When you practise</h3>
          <p className="muted small">Answers per weekday</p>
          <BarChart unit="answers" series={[{ name: 'Answers', color: SERIES.primary }]} height={150} data={weekdays.map((w) => ({ label: w.label, title: w.label, values: [w.value] }))} />
        </div>
      </section>

      <h2 className="section-title">Words you’ve kept</h2>
      {items.length === 0 ? (
        <Empty>Nothing here yet. Practise a few expressions, or use one in your next meeting, and it lands here.</Empty>
      ) : (
        <section className="panel">
          <ul className="rows">
            {items.map((p) => (
              <li key={p.id} className={p.learntVia === 'call' ? 'kept used-row' : 'kept'}>
                <div className="grow">
                  <strong>{p.text}</strong>{' '}
                  {p.learntVia === 'call' ? (
                    <span className="pill good">You made it yours in a meeting</span>
                  ) : p.learntVia === 'marked' ? (
                    <span className="pill">already known</span>
                  ) : (
                    <span className="pill accent">practised until it stuck</span>
                  )}
                  <div className="muted small">
                    {p.learntAt && dateTime(p.learntAt)}
                    {p.attempts.length > 0 && ` · ${p.attempts.filter((a) => a.correct).length}/${p.attempts.length} answers right`}
                  </div>
                  {p.usedIn.map((u, i) => (
                    <div key={i} className="used small">
                      <Quote text={u.quote} mark={p.text} tone="good" />
                      <span className="src">
                        {title(u.transcriptId)} {u.time && `· ${u.time}`}
                      </span>
                    </div>
                  ))}
                </div>
                <button className="link" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'active' })}>
                  Study again
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
