import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useNow, useStore } from '../store'
import { usePractice } from '../practice'
import { Empty, Evidence, PageHeader, PriorityMeter, Quote, relTime } from '../components'
import { formatGap, isStudyDay, nextPopup } from '../lib/schedule'
import { MAX_NEW, planSession } from '../lib/session'
import { memory, learnProgress } from '../lib/model'
import type { Phrase } from '../types'
import { JourneyCards } from './Home'
import { Icon } from '../icons'

// The analysis handoff's default: show the five highest-priority new phrases first.
const TOP = 5

const TYPE_LABEL_LOWER: Record<string, string> = {
  collocation: 'collocation',
  word_choice: 'word choice',
  precision: 'precision',
  vague_reference: 'vague reference',
  circumlocution: 'circumlocution',
  naturalness: 'naturalness',
}

export default function Study() {
  const { state, dispatch } = useStore()
  const { open } = usePractice()
  const now = useNow()
  const s = state.settings
  const plan = planSession(state.phrases, now, s)
  const inSession = new Set(plan.session.map((p) => p.id))
  const queued = plan.fresh.filter((p) => !inSession.has(p.id))
  const waiting = plan.due.filter((p) => !inSession.has(p.id))
  const removed = state.phrases.filter((p) => p.status === 'rejected')
  const [showAll, setShowAll] = useState(false)
  const [showRemoved, setShowRemoved] = useState(false)
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const nextAt = nextPopup(now, s, state.practiceClosedAt ?? 0)
  const next = nextAt === null ? null : new Date(nextAt)
  const today = isStudyDay(now, s) || s.days.length === 0
  const total = plan.due.length + plan.later.length + plan.fresh.length

  return (
    <>
      <PageHeader
        title="Vocabulary"
        sub={`Words worth keeping, found in your meetings and ranked by priority. Each session practises what's due, then adds up to ${MAX_NEW} new expressions. Each one comes back just before you'd forget it, and becomes yours once it sticks or you use it in a real meeting.`}
      >
        {plan.due.length > 0 && <span className="pill accent">{plan.due.length} due now</span>}
        {total > 0 && (
          <button onClick={open}>
            <Icon name="mic" size={18} /> Start session
          </button>
        )}
      </PageHeader>

      {total > 0 && (
        <p className="schedule-note muted small">
          {today ? 'Today is a study day. ' : 'Today is a day off; you can still practise. '}
          {next && `Next pop-up ${next.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}. `}
          Up to {s.perSession} phrase{s.perSession === 1 ? '' : 's'} per session{s.paused && ' · paused'} · <Link to="/settings">change schedule</Link>
        </p>
      )}

      <JourneyCards />

      <form
        className="panel add"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          dispatch({ type: 'addManual', text, note })
          setText('')
          setNote('')
        }}
      >
        <input placeholder="Add an expression, e.g. “to be on the same page”" value={text} onChange={(e) => setText(e.target.value)} />
        <input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button disabled={!text.trim()}>
          <Icon name="plus" size={18} /> Keep it
        </button>
      </form>

      {total === 0 ? (
        <Empty>
          {state.analysis.status === 'running'
            ? 'Memo is reading your meetings…'
            : state.transcripts.length
              ? 'Nothing to study. Add another meeting or an expression above.'
              : 'Add a meeting to find expressions worth keeping.'}
        </Empty>
      ) : (
        <>
          <Group
            title="Next session"
            hint={plan.session.length ? `${plan.session.length} of up to ${s.perSession}` : undefined}
            empty={plan.later.length ? `All caught up. Next phrase comes due ${relTime(plan.later[0].nextDue ?? now, now)}.` : 'All caught up.'}
            items={plan.session}
            now={now}
          />
          {waiting.length > 0 && <Group title="Due, after this session" hint={`over the ${s.perSession}-phrase limit`} items={waiting} now={now} />}
          {plan.later.length > 0 && <Group title="Coming up" items={plan.later} now={now} />}
          {queued.length > 0 && (
            <Group
              title="New, waiting their turn"
              hint={`highest priority first · ${MAX_NEW} join each session`}
              items={showAll ? queued : queued.slice(0, TOP)}
              now={now}
              footer={
                queued.length > TOP && (
                  <button className="link show-all" onClick={() => setShowAll(!showAll)}>
                    {showAll ? `Show top ${TOP} only` : `Show all ${queued.length}`}
                  </button>
                )
              }
            />
          )}
        </>
      )}

      {removed.length > 0 && (
        <section className="rejected">
          <button className="link" onClick={() => setShowRemoved(!showRemoved)}>
            {showRemoved ? 'Hide' : 'Show'} {removed.length} set aside
          </button>
          {showRemoved && (
            <ul className="list">
              {removed.map((p) => (
                <li key={p.id}>
                  <span>{p.text}</span>
                  <button className="link" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: p.attempts.length ? 'active' : 'new' })}>
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  )
}

function Group({ title, hint, items, now, empty, footer }: { title: string; hint?: string; items: Phrase[]; now: number; empty?: string; footer?: ReactNode }) {
  return (
    <section className="group">
      <h2>
        {title} {hint && <span className="muted small">{hint}</span>}
      </h2>
      {items.length === 0 ? (
        <p className="muted small">{empty}</p>
      ) : (
        <section className="panel">
          <ul className="rows">
            {items.map((p) => (
              <Row key={p.id} p={p} now={now} />
            ))}
          </ul>
        </section>
      )}
      {footer}
    </section>
  )
}

function Row({ p, now }: { p: Phrase; now: number }) {
  const { state, dispatch } = useStore()
  const [open, setOpen] = useState(false)
  const isNew = p.status === 'new'
  const isDue = !isNew && (p.nextDue ?? 0) <= now
  const mem = isNew ? null : memory(state.model, p.text, now)
  const right = p.attempts.filter((a) => a.correct).length
  // Only a learnt phrase shows 100%; one still in study tops out at 99%.
  const pct = isNew ? 0 : Math.min(99, Math.round(learnProgress(state.model, p.text, state.settings) * 100))

  return (
    <li className="study-row">
      <div className="row-main">
        {isNew ? <PriorityMeter p={p.priority} compact /> : <span className="row-spacer" aria-hidden="true" />}
        <div className="grow">
          <div className="title-row">
            <strong>{p.text}</strong>
            <span className={`phrase-progress${pct >= 100 ? ' done' : ''}`} title={`${pct}% of the way to learnt`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.text}: ${pct}% learnt`}>
              <span className="track">
                <span className="fill" style={{ width: `${Math.max(pct, isNew ? 0 : 4)}%` }} />
              </span>
              <span className="pct">{pct}%</span>
            </span>
            {p.ai && <span className="pill">{TYPE_LABEL_LOWER[p.ai.improvementType] ?? p.ai.improvementType}</span>}
            {p.source === 'manual' && <span className="pill">added by hand</span>}
          </div>
          <div className="muted small">
            {isNew ? (
              p.ai ? (
                <>
                  {p.ai.sense} · <span lang={state.settings.native}>{p.ai.nativeMeaning}</span> · instead of “{p.ai.originalExpression}”
                </>
              ) : p.source === 'manual' ? (
                p.why ?? 'Not practised yet'
              ) : (
                `instead of “${p.occurrences[0]?.weak ?? '—'}” · ${p.occurrences.length}×`
              )
            ) : (
              <>
                {p.attempts.length ? `${right}/${p.attempts.length} correct` : 'No attempts yet'}
                {mem && ` · weakest word “${mem.word}”: ${Math.round(mem.p * 100)}% recall, half-life ${formatGap(mem.halfLifeMs)}`}
              </>
            )}
          </div>
        </div>
        {isNew ? <span className="pill">new</span> : <span className={isDue ? 'pill accent' : 'pill'}>{relTime(p.nextDue ?? now, now)}</span>}
        {(p.ai || p.occurrences.length > 0 || p.attempts.length > 0) && (
          <button className="link" onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? 'Less' : 'Details'}
          </button>
        )}
        <button className="link danger" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'rejected' })} title="Take this expression out of your study list">
          Not for me
        </button>
      </div>
      {open && <Details p={p} />}
    </li>
  )
}

function Details({ p }: { p: Phrase }) {
  const { state } = useStore()
  const title = (id: string) => state.transcripts.find((t) => t.id === id)?.title ?? 'Removed call'
  const last = p.attempts.at(-1)
  const a = p.ai
  return (
    <div className="row-details">
      {a ? (
        <>
          <div className="rewrite">
            <p>
              <span className="tag">You said</span>
              <Quote text={a.originalSentence} mark={a.originalExpression} />
            </p>
            <p>
              <span className="tag">Better</span>
              <Quote text={a.improvedSentence} mark={p.text} tone="good" />
            </p>
          </div>
          <p className="small">{a.explanation}</p>
          <p className="src">{p.occurrences.map((o) => `${title(o.transcriptId)}${o.time ? ` · ${o.time}` : ''}`).join(' | ')}</p>
          <dl className="rationales small">
            <dt>Domain {a.scores.domain}/10</dt>
            <dd>{a.rationales.domain}</dd>
            <dt>Frequency {a.scores.frequency}/10</dt>
            <dd>{a.rationales.frequency}</dd>
            <dt>Improvement {a.scores.improvement}/10</dt>
            <dd>{a.rationales.improvement}</dd>
          </dl>
        </>
      ) : (
        <>
          {p.why && p.source !== 'manual' && <p className="small muted">{p.why}</p>}
          {p.occurrences.length > 0 && <Evidence occ={p.occurrences} transcripts={state.transcripts} />}
        </>
      )}
      {last?.said && (
        <p className="said small">
          Last answer {last.correct ? '✓' : '✗'} “{last.said}”
        </p>
      )}
    </div>
  )
}
