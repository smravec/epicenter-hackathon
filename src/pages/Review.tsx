import { useState } from 'react'
import { useStore } from '../store'
import { Empty, Evidence, PageHeader, PriorityMeter } from '../components'

export default function Review() {
  const { state, dispatch } = useStore()
  const [showRejected, setShowRejected] = useState(false)
  const pending = state.phrases.filter((p) => p.status === 'suggested').sort((a, b) => b.priority.score - a.priority.score)
  const rejected = state.phrases.filter((p) => p.status === 'rejected')

  return (
    <>
      <PageHeader
        title="To review"
        sub={`Better phrases ${state.learner || 'you'} could have used, ranked by domain fit, how often they'd come up, and how weak the original wording was.`}
      >
        {pending.length > 1 && (
          <button className="ghost" onClick={() => pending.forEach((p) => dispatch({ type: 'setStatus', id: p.id, status: 'backlog' }))}>
            Accept all {pending.length}
          </button>
        )}
      </PageHeader>

      {pending.length === 0 ? (
        <Empty>{state.transcripts.length ? 'Nothing left to review.' : 'Upload a call to get suggestions.'}</Empty>
      ) : (
        <div className="cards">
          {pending.map((p) => {
            const weak = [...new Set(p.occurrences.map((o) => `“${o.weak}”`))].join(', ')
            return (
              <article key={p.id} className="card suggestion">
                <PriorityMeter p={p.priority} />
                <div className="body">
                  <h3>{p.text}</h3>
                  <p className="instead">
                    instead of {weak} · <strong>{p.occurrences.length}×</strong>
                  </p>
                  {p.why && <p className="muted small">{p.why}</p>}
                  <Evidence occ={p.occurrences} transcripts={state.transcripts} />
                </div>
                <div className="actions">
                  <button onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'backlog' })}>Accept</button>
                  <button className="ghost" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'rejected' })}>
                    Reject
                  </button>
                </div>
              </article>
            )
          })}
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
