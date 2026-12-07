import { GOAL, INTERVALS_MIN, useNow, useStore } from '../store'
import { Empty, PageHeader, relTime } from '../components'

export default function Studying() {
  const { state, dispatch } = useStore()
  const now = useNow()
  const items = state.phrases.filter((p) => p.status === 'active').sort((a, b) => (a.nextDue ?? 0) - (b.nextDue ?? 0))
  const due = items.filter((p) => (p.nextDue ?? 0) <= now).length

  return (
    <>
      <PageHeader
        title="Studying"
        sub={`Each correct answer pushes the next repetition further out (${INTERVALS_MIN.join(' → ')} min). ${GOAL} correct in a row, or using the phrase in a real call, moves it to Learnt.`}
      >
        {items.length > 0 && <span className="pill accent">{due} due now</span>}
      </PageHeader>

      {items.length === 0 ? (
        <Empty>Nothing in study. Pick phrases from the backlog.</Empty>
      ) : (
        <div className="grid">
          {items.map((p) => {
            const right = p.attempts.filter((a) => a.correct).length
            const isDue = (p.nextDue ?? 0) <= now
            return (
              <article key={p.id} className={isDue ? 'card study due' : 'card study'}>
                <div className="top">
                  <h3>{p.text}</h3>
                  <span className={isDue ? 'pill accent' : 'pill'}>{relTime(p.nextDue ?? now, now)}</span>
                </div>
                <div className="ladder" title={`Stage ${p.stage} of ${GOAL}`}>
                  {Array.from({ length: GOAL }, (_, i) => (
                    <span key={i} className={i < p.stage ? 'on' : ''} />
                  ))}
                  <span className="muted small">
                    {p.stage}/{GOAL}
                  </span>
                </div>
                <p className="muted small">
                  {p.attempts.length ? `${right}/${p.attempts.length} correct` : 'No attempts yet'}
                  {p.attempts.length > 0 && ` · last ${p.attempts.at(-1)!.correct ? '✓' : '✗'}`}
                </p>
                <div className="actions row">
                  {/* Placeholder until the spoken drill (sentence → native language → speech-to-text check) is wired in. */}
                  <button onClick={() => dispatch({ type: 'review', id: p.id, correct: true })}>Said it right</button>
                  <button className="ghost" onClick={() => dispatch({ type: 'review', id: p.id, correct: false })}>
                    Missed
                  </button>
                  <button className="link" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'backlog' })}>
                    Pause
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
