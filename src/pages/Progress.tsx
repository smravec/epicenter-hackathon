import { Link } from 'react-router-dom'
import { useNow, useStore } from '../store'
import { Empty, PageHeader, Quote, dateTime } from '../components'
import { PhraseRow } from '../phrases'
import { Memo } from '../memo'
import { Icon } from '../icons'
import { byStage } from '../lib/journey'

export default function Progress() {
  const { state } = useStore()
  const now = useNow()
  const stages = byStage(state.phrases)
  const attempts = state.phrases.flatMap((p) => p.attempts)
  const right = attempts.filter((a) => a.correct).length
  const accuracy = attempts.length ? Math.round((right / attempts.length) * 100) : null
  const used = state.phrases
    .flatMap((p) => p.usedIn.map((u) => ({ p, u, t: state.transcripts.find((t) => t.id === u.transcriptId) })))
    .sort((a, b) => (b.t?.uploadedAt ?? 0) - (a.t?.uploadedAt ?? 0))
  const title = (id: string) => state.transcripts.find((t) => t.id === id)?.title ?? 'Removed meeting'

  const tiles = [
    { n: stages.yours.length, label: 'Made yours', icon: 'checkCircle' as const, cls: 't-yours' },
    { n: used.length, label: 'Used in real meetings', icon: 'star' as const, cls: 't-used' },
    { n: stages.active.length, label: 'In active study', icon: 'refresh' as const, cls: 't-active' },
    { n: accuracy === null ? '—' : `${accuracy}%`, label: `Right answers${attempts.length ? ` (${attempts.length} total)` : ''}`, icon: 'mic' as const, cls: 't-acc' },
  ]

  return (
    <>
      <PageHeader mood="encouraging" title="Your progress" sub="What counts is what you say in real meetings, not time spent in the app." />

      <div className="tiles">
        {tiles.map((t) => (
          <div key={t.label} className={`tile ${t.cls}`}>
            <Icon name={t.icon} size={24} />
            <strong>{t.n}</strong>
            <span>{t.label}</span>
          </div>
        ))}
      </div>

      <section className="block">
        <h2 className="section-title">You actually used these</h2>
        {used.length ? (
          <div className="wins">
            {used.map(({ p, u }, i) => (
              <article key={`${p.id}-${i}`} className="card win">
                <Memo mood="celebrating" size={64} />
                <div className="grow">
                  <p className="win-title">
                    <strong>{p.text}</strong> <span className="chip success">You made it yours</span>
                  </p>
                  <p className="small">
                    <Quote text={u.quote} mark={p.text} tone="good" />
                  </p>
                  <p className="src">
                    {title(u.transcriptId)} {u.time && `· ${u.time}`}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty mood="reminding">
            When you use a practised expression in a real meeting, it lands here. Upload the transcript afterwards and I’ll spot it. <Link to="/meetings">Go to meetings</Link>
          </Empty>
        )}
      </section>

      <section className="block">
        <h2 className="section-title">Made yours</h2>
        {stages.yours.length ? (
          <ul className="card list-card">
            {stages.yours.map((p) => (
              <PhraseRow key={p.id} p={p} now={now} />
            ))}
          </ul>
        ) : (
          <p className="muted">Nothing here yet. Expressions arrive once they stick in practice{state.transcripts.length ? '' : ', or when you use them in a meeting'}.</p>
        )}
      </section>

      {attempts.length > 0 && (
        <p className="muted small">
          <Icon name="clock" size={14} /> Last practice {dateTime(Math.max(...attempts.map((a) => a.at)))}
        </p>
      )}
    </>
  )
}
