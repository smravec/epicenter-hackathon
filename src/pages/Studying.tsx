import { Link } from 'react-router-dom'
import { useNow, useStore } from '../store'
import { usePractice } from '../practice'
import { Empty, PageHeader, relTime } from '../components'
import { formatGap, isStudyDay, nextSession } from '../lib/schedule'
import { gradeAnswer, memory } from '../lib/model'
import type { Phrase } from '../types'

export default function Studying() {
  const { state } = useStore()
  const { open } = usePractice()
  const now = useNow()
  const s = state.settings
  const items = state.phrases.filter((p) => p.status === 'active').sort((a, b) => (a.nextDue ?? 0) - (b.nextDue ?? 0))
  const due = items.filter((p) => (p.nextDue ?? 0) <= now)
  const session = due.slice(0, s.perSession)
  const waiting = due.slice(s.perSession)
  const later = items.filter((p) => (p.nextDue ?? 0) > now)
  const next = nextSession(now, s)
  const today = isStudyDay(now, s) || s.days.length === 0

  return (
    <>
      <PageHeader
        title="Studying"
        sub={`A Duolingo-style memory model (half-life regression) tracks every word: right answers stretch its half-life, misses shrink it, and a phrase comes back when its weakest word is 50% likely to be forgotten. A long enough half-life, or using the phrase in a real call, moves it to Learnt.`}
      >
        {items.length > 0 && <span className="pill accent">{due.length} due now</span>}
        {items.length > 0 && <button onClick={open}>Start session</button>}
      </PageHeader>

      {items.length > 0 && (
        <p className="schedule-note muted small">
          {today ? 'Today is a study day. ' : 'Today is a day off; you can still practise. '}
          {next && `Next session ${next.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}. `}
          Up to {s.perSession} phrase{s.perSession === 1 ? '' : 's'} per session · <Link to="/settings">change schedule</Link>
        </p>
      )}

      {items.length === 0 ? (
        <Empty>Nothing in study. Pick phrases from the backlog.</Empty>
      ) : (
        <>
          <Group
            title="This session"
            hint={session.length ? `${session.length} of ${s.perSession}` : undefined}
            items={session}
            now={now}
            empty={`All caught up. Next phrase comes due ${relTime(later[0]?.nextDue ?? now, now)}.`}
          />
          {waiting.length > 0 && <Group title="Waiting for the next session" hint={`over the ${s.perSession}-phrase limit`} items={waiting} now={now} />}
          {later.length > 0 && <Group title="Coming up" items={later} now={now} />}
        </>
      )}
    </>
  )
}

function Group({ title, hint, items, now, empty }: { title: string; hint?: string; items: Phrase[]; now: number; empty?: string }) {
  return (
    <section className={title.startsWith('Waiting') ? 'group waiting' : 'group'}>
      <h2>
        {title} {hint && <span className="muted small">{hint}</span>}
      </h2>
      {items.length === 0 ? (
        <p className="muted small">{empty}</p>
      ) : (
        <div className="grid">
          {items.map((p) => (
            <StudyCard key={p.id} p={p} now={now} />
          ))}
        </div>
      )}
    </section>
  )
}

function StudyCard({ p, now }: { p: Phrase; now: number }) {
  const { state, dispatch } = useStore()
  const goal = state.settings.steps
  const mem = memory(state.model, p.text, now)
  const review = (said: string) => dispatch({ type: 'review', id: p.id, graded: gradeAnswer(p.text, said), exercise: 'recall', firstTry: true })
  const right = p.attempts.filter((a) => a.correct).length
  const isDue = (p.nextDue ?? 0) <= now
  return (
    <article className={isDue ? 'card study due' : 'card study'}>
      <div className="top">
        <h3>{p.text}</h3>
        <span className={isDue ? 'pill accent' : 'pill'}>{relTime(p.nextDue ?? now, now)}</span>
      </div>
      <div className="ladder" title={`Stage ${p.stage} of ${goal}`}>
        {Array.from({ length: goal }, (_, i) => (
          <span key={i} className={i < p.stage ? 'on' : ''} />
        ))}
        <span className="muted small">
          {Math.min(p.stage, goal)}/{goal}
        </span>
      </div>
      <p className="muted small">
        {p.attempts.length ? `${right}/${p.attempts.length} correct` : 'No attempts yet'}
        {p.attempts.length > 0 && ` · last ${p.attempts.at(-1)!.correct ? '✓' : '✗'}`}
        {mem && ` · weakest word “${mem.word}”: ${Math.round(mem.p * 100)}% recall, half-life ${formatGap(mem.halfLifeMs)}`}
      </p>
      {p.attempts.at(-1)?.said && <p className="said small">“{p.attempts.at(-1)!.said}”</p>}
      <div className="actions row">
        {/* Placeholder until the spoken drill (sentence → native language → speech-to-text check) is wired in. */}
        <button onClick={() => review(p.text)}>Said it right</button>
        <button className="ghost" onClick={() => review('')}>
          Missed
        </button>
        <button className="link" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'backlog' })}>
          Pause
        </button>
      </div>
    </article>
  )
}
