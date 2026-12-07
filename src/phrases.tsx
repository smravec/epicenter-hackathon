import { useState } from 'react'
import { useStore } from './store'
import { usePractice } from './practice'
import { Evidence, Quote, dateTime, relTime } from './components'
import { Icon } from './icons'
import { formatGap } from './lib/schedule'
import { memory } from './lib/model'
import { improvementType, originalOf, priorityLevel, stageOf } from './lib/journey'
import type { Phrase } from './types'

/** "find the main reason → identify the underlying cause" */
export function Rewrite({ p }: { p: Phrase }) {
  const orig = originalOf(p)
  return (
    <div className="rewrite-line">
      {orig && (
        <>
          <s className="orig">{orig}</s>
          <Icon name="arrow" size={18} className="arrow" />
        </>
      )}
      <strong className="better">{p.text}</strong>
    </div>
  )
}

export function Meta({ p }: { p: Phrase }) {
  const type = improvementType(p)
  const level = priorityLevel(p)
  return (
    <p className="meta">
      {type && <span>{type}</span>}
      {p.status === 'new' && <span className={`prio prio-${level.toLowerCase()}`}>{level} priority</span>}
    </p>
  )
}

export function Ladder({ p }: { p: Phrase }) {
  const goal = useStore().state.settings.steps
  return (
    <span className="ladder" title={`${Math.min(p.stage, goal)} right in a row of ${goal}`} aria-label={`${Math.min(p.stage, goal)} of ${goal} correct in a row`}>
      {Array.from({ length: goal }, (_, i) => (
        <span key={i} className={i < p.stage ? 'on' : ''} />
      ))}
    </span>
  )
}

/** One expression, with the actions that fit where it is in the journey. */
export function PhraseRow({ p, now }: { p: Phrase; now: number }) {
  const { state, dispatch } = useStore()
  const { open } = usePractice()
  const [details, setDetails] = useState(false)
  const stage = stageOf(p)
  const isDue = p.status === 'active' && (p.nextDue ?? 0) <= now
  const mem = p.status === 'active' ? memory(state.model, p.text, now) : null
  const right = p.attempts.filter((a) => a.correct).length
  const set = (status: Phrase['status']) => dispatch({ type: 'setStatus', id: p.id, status })

  return (
    <li className={`phrase-row stage-${stage}`}>
      <div className="row-main">
        <span className="row-icon" aria-hidden="true">
          <Icon name={stage === 'yours' ? 'checkCircle' : stage === 'active' ? 'refresh' : 'chat'} size={20} />
        </span>
        <div className="grow">
          <Rewrite p={p} />
          <div className="row-sub">
            <Meta p={p} />
            {p.status === 'active' && (
              <span className="muted small">
                <Ladder p={p} /> {p.attempts.length ? `${right}/${p.attempts.length} right` : 'No answers yet'}
                {mem && ` · weakest word “${mem.word}” ${Math.round(mem.p * 100)}% recall`}
              </span>
            )}
            {p.status === 'learnt' && (
              <span className="muted small">
                {p.learntVia === 'call' ? 'Used in a real meeting' : p.learntVia === 'marked' ? 'Marked as known' : 'Finished drills'}
                {p.learntAt && ` · ${dateTime(p.learntAt)}`}
              </span>
            )}
            {p.source === 'manual' && p.why && <span className="muted small">{p.why}</span>}
          </div>
        </div>

        <div className="row-actions">
          {p.status === 'active' && <span className={isDue ? 'chip indigo' : 'chip'}>{relTime(p.nextDue ?? now, now)}</span>}
          {stage === 'discoveries' && (
            <>
              <button className="btn soft sm" onClick={() => dispatch({ type: 'keep', id: p.id })}>
                <Icon name="bookmark" size={16} /> Keep it
              </button>
              <button className="btn link muted sm" onClick={() => set('rejected')}>
                Not for me
              </button>
            </>
          )}
          {(stage === 'backlog' || stage === 'active') && (
            <>
              <button className="btn soft sm" onClick={() => open([p.id])}>
                <Icon name="mic" size={16} /> Practise
              </button>
              <button className="btn link muted sm" onClick={() => set('rejected')} title="Take this phrase out of your study list">
                Remove
              </button>
            </>
          )}
          {stage === 'yours' && (
            <button className="btn link sm" onClick={() => set('active')}>
              Study again
            </button>
          )}
          {stage === 'removed' && (
            <button className="btn link sm" onClick={() => set(p.attempts.length ? 'active' : 'new')}>
              <Icon name="undo" size={16} /> Restore
            </button>
          )}
          {(p.ai || p.occurrences.length > 0 || p.attempts.length > 0 || p.usedIn.length > 0) && (
            <button className="btn link sm" onClick={() => setDetails(!details)} aria-expanded={details}>
              {details ? 'Less' : 'Details'}
            </button>
          )}
        </div>
      </div>
      {details && <Details p={p} now={now} />}
    </li>
  )
}

function Details({ p, now }: { p: Phrase; now: number }) {
  const { state } = useStore()
  const title = (id: string) => state.transcripts.find((t) => t.id === id)?.title ?? 'Removed meeting'
  const last = p.attempts.at(-1)
  const a = p.ai
  const mem = p.status === 'active' ? memory(state.model, p.text, now) : null
  return (
    <div className="row-details">
      {a ? (
        <>
          <div className="compare">
            <p>
              <span className="tag">You said</span>
              <Quote text={a.originalSentence} mark={a.originalExpression} />
            </p>
            <p>
              <span className="tag good">Stronger</span>
              <Quote text={a.improvedSentence} mark={p.text} tone="good" />
            </p>
          </div>
          <p className="small">
            {a.explanation} <span className="muted" lang={state.settings.native}>({a.nativeMeaning})</span>
          </p>
          <p className="src">{p.occurrences.map((o) => `${title(o.transcriptId)}${o.time ? ` · ${o.time}` : ''}`).join(' | ')}</p>
          <dl className="rationales small">
            <dt>Domain fit {a.scores.domain}/10</dt>
            <dd>{a.rationales.domain}</dd>
            <dt>Frequency {a.scores.frequency}/10</dt>
            <dd>{a.rationales.frequency}</dd>
            <dt>Improvement {a.scores.improvement}/10</dt>
            <dd>{a.rationales.improvement}</dd>
          </dl>
        </>
      ) : (
        <>
          {p.why && p.source !== 'manual' && <p className="small">{p.why}</p>}
          {p.occurrences.length > 0 && <Evidence occ={p.occurrences} transcripts={state.transcripts} />}
        </>
      )}
      {p.usedIn.map((u, i) => (
        <div key={i} className="used small">
          <Quote text={u.quote} mark={p.text} tone="good" />
          <span className="src">
            Used in {title(u.transcriptId)} {u.time && `· ${u.time}`}
          </span>
        </div>
      ))}
      {mem && <p className="small muted">Memory: half-life {formatGap(mem.halfLifeMs)} for “{mem.word}”.</p>}
      {last?.said && (
        <p className="said small">
          Last answer {last.correct ? '✓' : '✗'} “{last.said}”
        </p>
      )}
    </div>
  )
}
