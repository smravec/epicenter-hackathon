import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useNow, useStore } from '../store'
import { ConfirmDialog, Empty, PageHeader, PriorityMeter, Quote, relTime } from '../components'
import { applyFix, sentenceWith } from '../lib/improvements'
import { formatGap } from '../lib/schedule'
import { MAX_NEW, planSession } from '../lib/session'
import { memory, learnProgress } from '../lib/model'
import type { Phrase } from '../types'
import { JourneyCards } from './Home'
import { phraseInNative } from '../lib/sentences'
import { languageName } from '../lib/languages'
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
  const total = plan.due.length + plan.later.length + plan.fresh.length

  return (
    <>
      <PageHeader title="Vocabulary" />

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
            {showRemoved ? 'Hide' : 'Show'} {removed.length} removed from study plan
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
  const [confirming, setConfirming] = useState(false)
  const isNew = p.status === 'new'
  const isDue = !isNew && (p.nextDue ?? 0) <= now
  const mem = isNew ? null : memory(state.model, p.text, now)
  const right = p.attempts.filter((a) => a.correct).length
  const native = phraseInNative(p, state.settings.native)
  // How often Memo heard you say the weaker wording where this expression would have fit, across all uploaded calls.
  const noticed = p.occurrences.length
  // Only a learnt phrase shows 100%; one still in study tops out at 99%.
  const pct = isNew ? 0 : Math.min(99, Math.round(learnProgress(state.model, p.text, state.settings) * 100))

  return (
    <li className="study-row">
      <div className="row-main">
        {isNew ? <PriorityMeter p={p.priority} compact /> : <span className="row-spacer" aria-hidden="true" />}
        <div className="grow">
          <div className="title-row">
            <strong>{p.text}</strong>
            {native && (
              <span className="phrase-native" lang={state.settings.native} title={`In ${languageName(state.settings.native)}`}>
                {native}
              </span>
            )}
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
                `instead of “${p.occurrences[0]?.weak ?? '—'}”`
              )
            ) : (
              <>
                {p.attempts.length ? `${right}/${p.attempts.length} correct` : 'No attempts yet'}
                {mem && ` · weakest word “${mem.word}”: ${Math.round(mem.p * 100)}% recall, half-life ${formatGap(mem.halfLifeMs)}`}
              </>
            )}
          </div>
        </div>
        <span className="noticed" title={`Memo noticed ${noticed} time${noticed === 1 ? '' : 's'} in your meetings where this expression would have fit`}>
          <strong>{noticed}×</strong>
          <span>{noticed === 1 ? 'time' : 'times'} it fit</span>
        </span>
        <span className={`phrase-progress${pct >= 100 ? ' done' : ''}`} title={`${pct}% of the way to learnt`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.text}: ${pct}% learnt`}>
          <span className="track">
            <span className="fill" style={{ width: `${Math.max(pct, isNew ? 0 : 4)}%` }} />
          </span>
          <span className="pct">{pct}%</span>
        </span>
        {isNew ? <span className="pill">new</span> : <span className={isDue ? 'pill accent' : 'pill'}>{relTime(p.nextDue ?? now, now)}</span>}
        {p.ai || p.occurrences.length > 0 || p.attempts.length > 0 ? (
          <button className="link" onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? 'Less' : 'Details'}
          </button>
        ) : (
          <span />
        )}
        <button className="link danger remove-btn" onClick={() => setConfirming(true)}>
          <Icon name="trash" size={16} /> Remove from study plan
        </button>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Remove from your study plan?"
          body={
            <>
              <p>
                “<strong>{p.text}</strong>” won’t come up in practice any more.
              </p>
              <p className="small">You can bring it back from “Removed from study plan” at the bottom of this page.</p>
            </>
          }
          confirm="Remove"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            dispatch({ type: 'setStatus', id: p.id, status: 'rejected' })
          }}
        />
      )}
      {open && <Details p={p} />}
    </li>
  )
}

/** Where the weaker wording was said, with the call, its date and time, and how BetterSaid would put it. */
function Details({ p }: { p: Phrase }) {
  const { state } = useStore()
  const [all, setAll] = useState(false)
  const last = p.attempts.at(-1)
  const a = p.ai
  const shown = all ? p.occurrences : p.occurrences.slice(0, 2)
  return (
    <div className="row-details">
      {p.occurrences.length === 0 && <p className="small muted">{p.source === 'manual' ? 'Added by hand, not found in a meeting yet.' : 'Not found in a meeting.'}</p>}
      {shown.map((o, i) => {
        const t = state.transcripts.find((x) => x.id === o.transcriptId)
        const weak = a ? a.originalExpression : o.weak
        const said = a && o.quote.includes(a.originalSentence) ? a.originalSentence : sentenceWith(o.quote, weak)
        const better = a && said === a.originalSentence && !p.edited ? a.improvedSentence : applyFix(said, weak, p.text)
        return (
          <div className="said-card" key={`${o.transcriptId}-${o.time}-${i}`}>
            <div className="said-meta">
              <Icon name="video" size={16} />
              {t ? (
                <Link to="/meetings" state={{ open: t.id }} className="said-call">
                  {t.title}
                </Link>
              ) : (
                <span className="muted">Removed call</span>
              )}
              {t?.date && <span className="small">{t.date}</span>}
              {o.time && <span className="small">at {o.time}</span>}
            </div>
            <p className="said-line">
              <span className="tag">You said</span>
              <Quote text={said} mark={weak} />
            </p>
            {better && (
              <p className="said-line">
                <span className="tag good">BetterSaid</span>
                <Quote text={better} mark={p.text} tone="good" />
              </p>
            )}
          </div>
        )
      })}
      {p.occurrences.length > 2 && (
        <button className="link show-all" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${p.occurrences.length} times you said it`}
        </button>
      )}
      {a ? <p className="small">{a.explanation}</p> : p.why && p.source !== 'manual' && <p className="small muted">{p.why}</p>}
      {a && (
        <dl className="rationales small">
          <dt>Domain {a.scores.domain}/10</dt>
          <dd>{a.rationales.domain}</dd>
          <dt>Frequency {a.scores.frequency}/10</dt>
          <dd>{a.rationales.frequency}</dd>
          <dt>Improvement {a.scores.improvement}/10</dt>
          <dd>{a.rationales.improvement}</dd>
        </dl>
      )}
      {last?.said && (
        <p className="said small">
          Last answer {last.correct ? '✓' : '✗'} “{last.said}”
        </p>
      )}
    </div>
  )
}
