import { useStore } from '../store'
import { Empty, PageHeader, Quote, dateTime } from '../components'
import { journey } from '../lib/journey'
import Memo from '../Memo'

export default function Learnt() {
  const { state, dispatch } = useStore()
  const items = state.phrases.filter((p) => p.status === 'learnt').sort((a, b) => (b.learntAt ?? 0) - (a.learntAt ?? 0))
  const title = (id: string) => state.transcripts.find((t) => t.id === id)?.title ?? 'Removed meeting'
  const j = journey(state)
  const attempts = state.phrases.flatMap((p) => p.attempts)
  const right = attempts.filter((a) => a.correct).length

  const stats: [string, string | number, string][] = [
    ['Made yours', j.learnt.length, 'expressions you’ve kept'],
    ['Used in meetings', j.usedInCalls.length, 'spotted in a real conversation'],
    ['In active study', j.active.length, 'coming back on schedule'],
    ['Answers', attempts.length ? `${Math.round((right / attempts.length) * 100)}%` : '—', `right, across ${attempts.length} repetition${attempts.length === 1 ? '' : 's'}`],
  ]

  return (
    <>
      <PageHeader title="Progress" sub="Your active vocabulary: expressions you finished practising or, better still, used on your own in a real meeting." />

      <section className="progress-hero">
        <Memo mood={j.usedInCalls.length ? 'celebrating' : 'encouraging'} size={130} />
        <div className="stat-grid">
          {stats.map(([label, v, sub]) => (
            <div key={label} className="stat">
              <span className="stat-num">{v}</span>
              <span className="stat-label">{label}</span>
              <span className="muted small">{sub}</span>
            </div>
          ))}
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
