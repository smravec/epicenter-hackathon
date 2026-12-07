import { Link } from 'react-router-dom'
import { useNow, useStore } from '../store'
import { usePractice } from '../practice'
import { Memo } from '../memo'
import { Icon, type IconName } from '../icons'
import { Meta, Rewrite } from '../phrases'
import { relTime } from '../components'
import { byStage, callDate, callStats, type Stage } from '../lib/journey'
import { planSession, sessionQueue } from '../lib/session'

const JOURNEY: { stage: Stage; label: string; sub: string; icon: IconName }[] = [
  { stage: 'discoveries', label: 'New discoveries', sub: 'Waiting for your OK', icon: 'sparkle' },
  { stage: 'backlog', label: 'In your backlog', sub: 'Saved for later', icon: 'bookmark' },
  { stage: 'active', label: 'In active study', sub: 'Practising now', icon: 'refresh' },
  { stage: 'yours', label: 'Made yours', sub: '', icon: 'checkCircle' },
]

export default function Home() {
  const { state } = useStore()
  const { open } = usePractice()
  const now = useNow()
  const stages = byStage(state.phrases)
  const queue = sessionQueue(state.phrases, now, state.settings)
  const plan = planSession(state.phrases, now, state.settings)
  const usedInCalls = stages.yours.filter((p) => p.usedIn.length > 0).length
  // Highest-priority expressions not practised yet: discoveries first, then the backlog.
  const opportunities = [...stages.discoveries, ...stages.backlog].slice(0, 3)
  const meetings = [...state.transcripts].reverse()
  const hasAny = state.phrases.some((p) => p.status !== 'rejected')

  return (
    <div className="home">
      <div className="home-main">
        <section className="hero">
          <div className="hero-text">
            <h1>Ready to speak?</h1>
            <p>A few minutes today to turn your meeting insights into real progress.</p>
            {queue.length > 0 ? (
              <button className="btn primary lg" onClick={() => open()}>
                <Icon name="mic" size={22} /> Start today’s practice
              </button>
            ) : (
              <Link className="btn primary lg" to="/meetings">
                <Icon name="video" size={22} /> {state.transcripts.length ? 'Add another meeting' : 'Add your first meeting'}
              </Link>
            )}
          </div>
          <div className="hero-art" aria-hidden="true">
            <span className="blob" />
            <Memo mood="practising" size={250} className="float" />
          </div>
        </section>

        <section className="block">
          <h2 className="section-title">Your vocabulary journey</h2>
          <div className="journey">
            {JOURNEY.map(({ stage, label, sub, icon }) => (
              <Link key={stage} to={`/vocabulary?tab=${stage}`} className={`journey-card j-${stage}`}>
                <Icon name={icon} size={28} className="j-icon" />
                <span className="j-num" key={stages[stage].length}>
                  {stages[stage].length}
                </span>
                <span className="j-label">{label}</span>
                <span className="j-sub">{stage === 'yours' ? `${usedInCalls} used in real meetings` : sub}</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="block">
          <div className="section-head">
            <h2 className="section-title">Latest learning opportunities</h2>
            {opportunities.length > 0 && (
              <Link to="/vocabulary" className="see-all">
                See all <Icon name="arrow" size={18} />
              </Link>
            )}
          </div>
          {opportunities.length ? (
            <ul className="card list-card">
              {opportunities.map((p) => (
                <li key={p.id} className="opp">
                  <span className="row-icon" aria-hidden="true">
                    <Icon name="chat" size={20} />
                  </span>
                  <div className="grow">
                    <Rewrite p={p} />
                    <Meta p={p} />
                  </div>
                  <button className="btn soft" onClick={() => open([p.id])}>
                    <Icon name="mic" size={18} /> Practise
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="card empty-inline">
              <Memo mood="thinking" size={72} />
              <p>
                {state.analysis.status === 'running'
                  ? 'I’m reading your meetings for expressions worth keeping…'
                  : hasAny
                    ? 'No new expressions waiting. Add another meeting and I’ll look for more.'
                    : 'Add a meeting and I’ll find expressions worth keeping.'}{' '}
                <Link to="/meetings">Go to meetings</Link>
              </p>
            </div>
          )}
        </section>
      </div>

      <aside className="home-side">
        <section className="card next-up">
          <Memo mood={queue.length ? 'reminding' : 'welcoming'} size={110} className="peek" />
          <p className="muted">Next up</p>
          <h2>Let’s make it stick</h2>
          {queue.length ? (
            <>
              <p className="muted">
                {queue.length} expression{queue.length === 1 ? '' : 's'} · about {Math.max(1, Math.round(queue.length * 1))} minute{queue.length === 1 ? '' : 's'}
                {plan.due.length > 0 && ` · ${plan.due.length} due for repetition`}
              </p>
              <div className="dots" aria-hidden="true">
                {queue.slice(0, 10).map((id, i) => {
                  const p = state.phrases.find((x) => x.id === id)
                  return <span key={i} className={p?.status === 'active' ? 'due' : ''} title={p?.text} />
                })}
              </div>
              <button className="btn primary block" onClick={() => open()}>
                <Icon name="mic" size={20} /> Continue practice
              </button>
            </>
          ) : (
            <p className="muted">
              {plan.later.length
                ? `All caught up. Next repetition ${relTime(plan.later[0].nextDue ?? now, now)}.`
                : 'Nothing to repeat yet. Expressions from your meetings will show up here.'}
            </p>
          )}
        </section>

        <section className="card meetings-card">
          <div className="section-head">
            <h2>Your meetings</h2>
            <Link to="/meetings" className="see-all">
              See all <Icon name="arrow" size={18} />
            </Link>
          </div>
          {meetings.length ? (
            <ul>
              {meetings.slice(0, 3).map((t) => {
                const { fresh, used } = callStats(t, state.phrases)
                return (
                  <li key={t.id}>
                    <Link to={`/meetings?open=${t.id}`} className="meeting-row">
                      <span className="row-icon" aria-hidden="true">
                        <Icon name="video" size={20} />
                      </span>
                      <span className="grow">
                        <strong>{t.title}</strong>
                        <span className="muted small">{callDate(t)}</span>
                      </span>
                      {used.length > 0 ? (
                        <span className="chip success">
                          <Icon name="check" size={14} /> Used {used.length}
                        </span>
                      ) : fresh.length > 0 ? (
                        <span className="chip lavender">{fresh.length} new</span>
                      ) : null}
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="muted small">No meetings yet. Upload a transcript to get started.</p>
          )}
        </section>

        <Achievement />
      </aside>
    </div>
  )
}

function Achievement() {
  const { state } = useStore()
  const last = state.transcripts.at(-1)
  const usedLast = last ? callStats(last, state.phrases).used.length : 0
  const usedEver = state.phrases.filter((p) => p.usedIn.length > 0).length
  const active = state.phrases.filter((p) => p.status === 'active').length

  const [mood, text] =
    usedLast > 0
      ? (['celebrating', `You actually used ${usedLast} expression${usedLast === 1 ? '' : 's'} in your last meeting!`] as const)
      : usedEver > 0
        ? (['encouraging', `You’ve used ${usedEver} expression${usedEver === 1 ? '' : 's'} in real meetings so far.`] as const)
        : active > 0
          ? (['reminding', 'Try one of your expressions in your next meeting. I’ll spot it in the transcript.'] as const)
          : (['welcoming', 'When you use a practised expression in a real meeting, I’ll celebrate it here.'] as const)

  return (
    <Link to="/progress" className={`card achievement${usedLast ? ' shine' : ''}`}>
      <Memo mood={mood} size={120} />
      <p>{text}</p>
      <span className="chev" aria-hidden="true">
        <Icon name="chevron" size={18} />
      </span>
      <span className="sr-only">See your progress</span>
    </Link>
  )
}
