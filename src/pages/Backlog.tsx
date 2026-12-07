import { useState } from 'react'
import { useStore } from '../store'
import { Empty, PageHeader, PriorityMeter } from '../components'

export default function Backlog() {
  const { state, dispatch } = useStore()
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const items = state.phrases.filter((p) => p.status === 'backlog').sort((a, b) => b.priority.score - a.priority.score)

  return (
    <>
      <PageHeader title="Backlog" sub="Phrases you accepted, waiting to be studied. Using one in a new call marks it learnt straight away." />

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
        <input placeholder="Add a phrase by hand, e.g. “to be on the same page”" value={text} onChange={(e) => setText(e.target.value)} />
        <input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button disabled={!text.trim()}>Add to backlog</button>
      </form>

      {items.length === 0 ? (
        <Empty>The backlog is empty. Accept suggestions on the review page or add a phrase above.</Empty>
      ) : (
        <section className="panel">
          <ul className="rows">
            {items.map((p) => (
              <li key={p.id}>
                <PriorityMeter p={p.priority} compact />
                <div className="grow">
                  <strong>{p.text}</strong>
                  <div className="muted small">
                    {p.source === 'manual' ? <span className="pill">added by hand</span> : `instead of “${p.occurrences[0]?.weak ?? '—'}” · ${p.occurrences.length}×`}
                    {p.why && ` · ${p.why}`}
                  </div>
                </div>
                <button onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'active' })}>Start studying</button>
                <button className="link danger" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: p.source === 'manual' ? 'rejected' : 'suggested' })}>
                  {p.source === 'manual' ? 'Drop' : 'Back to review'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
