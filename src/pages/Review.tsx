import { useState } from 'react'
import { useStore } from '../store'
import { Empty, Evidence, PageHeader, PriorityMeter, Quote } from '../components'
import { compareAi } from '../lib/ai'
import type { Phrase } from '../types'

// The handoff's default: show the five highest-priority suggestions first.
const TOP = 5

const TYPE_LABEL: Record<string, string> = {
  collocation: 'collocation',
  word_choice: 'word choice',
  precision: 'precision',
  vague_reference: 'vague reference',
  circumlocution: 'circumlocution',
  naturalness: 'naturalness',
}

export default function Review() {
  const { state, dispatch } = useStore()
  const [showRejected, setShowRejected] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const pending = state.phrases
    .filter((p) => p.status === 'suggested')
    .sort((a, b) => (a.ai && b.ai ? compareAi(a, b) : b.priority.score - a.priority.score))
  const shown = showAll ? pending : pending.slice(0, TOP)
  const rejected = state.phrases.filter((p) => p.status === 'rejected')
  const ai = state.analysis.engine === 'ai'

  return (
    <>
      <PageHeader
        title="To review"
        sub={
          ai
            ? `Phrases Claude found in ${state.learner || 'your'} own turns, ranked by priority = 4 × domain + 3.5 × frequency + 2.5 × improvement (scores 0–10).`
            : `Better phrases ${state.learner || 'you'} could have used, ranked by domain fit, how often they'd come up, and how weak the original wording was.`
        }
      >
        {pending.length > 1 && (
          <button className="ghost" onClick={() => shown.forEach((p) => dispatch({ type: 'setStatus', id: p.id, status: 'backlog' }))}>
            Accept {shown.length === pending.length ? `all ${pending.length}` : `these ${shown.length}`}
          </button>
        )}
      </PageHeader>

      {pending.length === 0 ? (
        <Empty>
          {state.transcripts.length
            ? state.analysis.status === 'running'
              ? 'Analyzing your calls…'
              : ai
                ? 'Nothing to review. Claude found no wording worth changing that you have not already decided on.'
                : 'Nothing left to review.'
            : 'Upload a call to get suggestions.'}
        </Empty>
      ) : (
        <div className="cards">
          {shown.map((p) => (p.ai ? <AiCard key={p.id} p={p} /> : <RuleCard key={p.id} p={p} />))}
          {pending.length > TOP && (
            <button className="link show-all" onClick={() => setShowAll(!showAll)}>
              {showAll ? `Show top ${TOP} only` : `Show all ${pending.length} suggestions`}
            </button>
          )}
        </div>
      )}

      {rejected.length > 0 && (
        <section className="rejected">
          <button className="link" onClick={() => setShowRejected(!showRejected)}>
            {showRejected ? 'Hide' : 'Show'} {rejected.length} rejected
          </button>
          {showRejected && (
            <ul className="list">
              {rejected.map((p) => (
                <li key={p.id}>
                  <span>{p.text}</span>
                  <button className="link" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'suggested' })}>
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

function Decide({ p }: { p: Phrase }) {
  const { dispatch } = useStore()
  return (
    <div className="actions">
      <button onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'backlog' })}>Accept</button>
      <button className="ghost" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'rejected' })}>
        Reject
      </button>
    </div>
  )
}

function RuleCard({ p }: { p: Phrase }) {
  const { state } = useStore()
  const weak = [...new Set(p.occurrences.map((o) => `“${o.weak}”`))].join(', ')
  return (
    <article className="card suggestion">
      <PriorityMeter p={p.priority} />
      <div className="body">
        <h3>{p.text}</h3>
        <p className="instead">
          instead of {weak} · <strong>{p.occurrences.length}×</strong>
        </p>
        {p.why && <p className="muted small">{p.why}</p>}
        <Evidence occ={p.occurrences} transcripts={state.transcripts} />
      </div>
      <Decide p={p} />
    </article>
  )
}

function AiCard({ p }: { p: Phrase }) {
  const { state } = useStore()
  const a = p.ai!
  const [why, setWhy] = useState(false)
  const title = (id: string) => state.transcripts.find((t) => t.id === id)?.title ?? 'Removed call'
  return (
    <article className="card suggestion">
      <PriorityMeter p={p.priority} />
      <div className="body">
        <div className="title-row">
          <h3>{p.text}</h3>
          <span className="pill">{TYPE_LABEL[a.improvementType] ?? a.improvementType}</span>
          {a.confidence === 'medium' && <span className="pill">medium confidence</span>}
        </div>
        <p className="muted small">
          {a.sense} · <span lang={state.settings.native}>{a.nativeMeaning}</span> · used where it fits <strong>{a.observed}×</strong>
        </p>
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
        <p className="src">
          {p.occurrences.map((o) => `${title(o.transcriptId)}${o.time ? ` · ${o.time}` : ''}`).join(' | ')}
        </p>
        <button className="link inline-link why-link" onClick={() => setWhy(!why)}>
          {why ? 'Hide scores' : 'Why this score?'}
        </button>
        {why && (
          <dl className="rationales small">
            <dt>Domain {a.scores.domain}/10</dt>
            <dd>{a.rationales.domain}</dd>
            <dt>Frequency {a.scores.frequency}/10</dt>
            <dd>{a.rationales.frequency}</dd>
            <dt>Improvement {a.scores.improvement}/10</dt>
            <dd>{a.rationales.improvement}</dd>
          </dl>
        )}
      </div>
      <Decide p={p} />
    </article>
  )
}
