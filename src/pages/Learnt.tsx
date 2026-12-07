import { useStore } from '../store'
import { Empty, PageHeader, Quote, dateTime } from '../components'

export default function Learnt() {
  const { state, dispatch } = useStore()
  const items = state.phrases.filter((p) => p.status === 'learnt').sort((a, b) => (b.learntAt ?? 0) - (a.learntAt ?? 0))
  const title = (id: string) => state.transcripts.find((t) => t.id === id)?.title ?? 'Removed call'

  return (
    <>
      <PageHeader title="Learnt" sub="Your active vocabulary: phrases you finished drilling or, better, used on your own in a real call." />
      {items.length === 0 ? (
        <Empty>No learnt phrases yet.</Empty>
      ) : (
        <section className="panel">
          <ul className="rows">
            {items.map((p) => (
              <li key={p.id}>
                <div className="grow">
                  <strong>{p.text}</strong>{' '}
                  {p.learntVia === 'call' ? (
                    <span className="pill good">used in a call</span>
                  ) : p.learntVia === 'marked' ? (
                    <span className="pill">marked as learnt</span>
                  ) : (
                    <span className="pill">finished drills</span>
                  )}
                  <div className="muted small">
                    {p.learntAt && dateTime(p.learntAt)}
                    {p.attempts.length > 0 && ` · ${p.attempts.filter((a) => a.correct).length}/${p.attempts.length} drills correct`}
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
                <button className="link" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'backlog' })}>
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
