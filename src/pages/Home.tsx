import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadSampleData } from '../lib/samples'
import { useNow, useStore } from '../store'
import { usePractice } from '../practice'
import { planSession } from '../lib/session'
import { callStats, journey, kindOf, latestCall, minutesFor, originalOf, priorityLevel } from '../lib/journey'
import { relTime } from '../components'
import Memo from '../Memo'
import { Icon, type IconName } from '../icons'

export default function Home() {
  const { state, dispatch } = useStore()
  // A new dashboard starts with the sample meetings, so there's something to explore right away.
  useEffect(() => {
    if (state.transcripts.length === 0) loadSampleData(state, dispatch)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.transcripts.length])
  const { open, openWith } = usePractice()
  const now = useNow()
  const j = journey(state)
  const plan = planSession(state.phrases, now, state.settings)
  const opportunities = j.fresh.slice(0, 3)

  return (
    <div className="home">
      <div className="home-main">
        <section className="hero">
          <div className="hero-text">
            <h1>Ready to speak?</h1>
            <p>A few minutes today to turn your meeting insights into real progress.</p>
            <button className="btn-lg" onClick={open}>
              <Icon name="mic" size={22} /> Start today's practice
            </button>
          </div>
          <div className="hero-art" aria-hidden="true">
            <span className="blob" />
            <Memo mood="practising" size={230} />
          </div>
        </section>

        <section>
          <h2 className="section-title">Your vocabulary journey</h2>
          <JourneyCards />
        </section>

        <section>
          <div className="section-head">
            <h2 className="section-title">Latest learning opportunities</h2>
            <Link to="/vocabulary" className="see-all">
              See all <Icon name="arrow" size={16} />
            </Link>
          </div>
          {opportunities.length === 0 ? (
            <div className="empty">
              {state.transcripts.length ? (
                <>No new expressions right now. Every meeting you add brings new ones.</>
              ) : (
                <>
                  Add a meeting and Memo will find expressions worth keeping. <Link to="/meetings">Go to Meetings</Link>
                </>
              )}
            </div>
          ) : (
            <ul className="opps card-list">
              {opportunities.map((p) => {
                const orig = originalOf(p)
                return (
                  <li key={p.id}>
                    <span className="opp-icon">
                      <Icon name="chat" size={20} />
                    </span>
                    <div className="grow">
                      <p className="opp-text">
                        {orig && (
                          <>
                            <s>{orig}</s>
                            <Icon name="arrow" size={18} className="opp-arrow" />
                          </>
                        )}
                        <strong>{p.text}</strong>
                      </p>
                      <p className="muted small">
                        {kindOf(p)} · {priorityLevel(p)} priority
                      </p>
                    </div>
                    <button className="soft" onClick={() => openWith([p.id])}>
                      <Icon name="mic" size={16} /> Practise
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <aside className="home-side">
        <NextUp plan={plan} now={now} onStart={open} />
        <MeetingsCard />
        <Achievement />
        <UseItCard />
      </aside>
    </div>
  )
}

export function JourneyCards() {
  const { state } = useStore()
  const j = journey(state)
  const cards: [string, IconName, number, string, string, string][] = [
    ['discover', 'sparkle', j.discoveries.length, 'New discoveries', j.latest ? 'From your latest meeting' : 'Add a meeting to start', '/vocabulary'],
    ['backlog', 'bookmark', j.backlog.length, 'In your backlog', 'Waiting their turn', '/vocabulary'],
    ['active', 'refresh', j.active.length, 'In active study', 'Practising now', '/vocabulary'],
    ['yours', 'check', j.learnt.length, 'Made yours', `${j.usedInCalls.length} used in real meetings`, '/progress'],
  ]
  return (
    <div className="journey">
      {cards.map(([k, icon, n, label, sub, to]) => (
        <Link key={k} to={to} className={`journey-card ${k}`}>
          <span className="j-icon">
            <Icon name={icon} size={26} />
          </span>
          <span className="j-num" key={n}>
            {n}
          </span>
          <span className="j-label">{label}</span>
          <span className="j-sub">{sub}</span>
        </Link>
      ))}
    </div>
  )
}

function NextUp({ plan, now, onStart }: { plan: ReturnType<typeof planSession>; now: number; onStart: () => void }) {
  const n = plan.session.length
  if (n === 0 && plan.later.length === 0)
    return (
      <section className="side-card next-up">
        <p className="eyebrow muted">Next up</p>
        <h3>Nothing to practise yet</h3>
        <p className="muted">Add a meeting and Memo will line up your first expressions.</p>
        <Link to="/meetings" className="btn-block">
          <Icon name="video" size={20} /> Add a meeting
        </Link>
      </section>
    )
  if (n === 0)
    return (
      <section className="side-card next-up">
        <Memo mood="reminding" size={96} className="corner" />
        <p className="eyebrow muted">Next up</p>
        <h3>All caught up</h3>
        <p className="muted">Next repetition {relTime(plan.later[0].nextDue ?? now, now)}.</p>
        <button className="btn-block" onClick={onStart}>
          <Icon name="mic" size={20} /> Practise ahead
        </button>
      </section>
    )
  return (
    <section className="side-card next-up">
      <Memo mood="encouraging" size={96} className="corner" />
      <p className="eyebrow muted">Next up</p>
      <h3>Let’s make it stick</h3>
      <p className="muted">
        {n} expression{n === 1 ? '' : 's'} · about {minutesFor(n)} minute{minutesFor(n) === 1 ? '' : 's'}
      </p>
      <ol className="dots" aria-label={`${n} expressions in the next session`}>
        {plan.session.slice(0, 8).map((p, i) => (
          <li key={p.id} className={i === 0 ? 'on' : ''} title={p.text} />
        ))}
      </ol>
      <button className="btn-block" onClick={onStart}>
        <Icon name="mic" size={20} /> Continue practice
      </button>
    </section>
  )
}

function MeetingsCard() {
  const { state } = useStore()
  const recent = [...state.transcripts].reverse().slice(0, 3)
  return (
    <section className="side-card meetings">
      <div className="section-head">
        <h3>Your meetings</h3>
        <Link to="/meetings" className="see-all">
          See all <Icon name="arrow" size={16} />
        </Link>
      </div>
      {recent.length === 0 ? (
        <p className="muted small">No meetings yet.</p>
      ) : (
        <ul className="meeting-list">
          {recent.map((t) => {
            const { found, used } = callStats(state, t)
            return (
              <li key={t.id}>
                <Link to="/meetings" state={{ open: t.id }}>
                  <span className="m-icon">
                    <Icon name="video" size={20} />
                  </span>
                  <span className="grow">
                    <strong>{t.title}</strong>
                    <span className="muted small">{t.date || t.fileName}</span>
                  </span>
                  {used.length > 0 ? (
                    <span className="badge good">
                      <Icon name="check" size={14} /> Used {used.length}
                    </span>
                  ) : found > 0 ? (
                    <span className="badge">{found} new</span>
                  ) : null}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function Achievement() {
  const { state } = useStore()
  const latest = latestCall(state)
  const usedLast = latest ? callStats(state, latest).used : []
  const { usedInCalls } = journey(state)

  if (usedLast.length > 0 || usedInCalls.length > 0) {
    const n = usedLast.length || usedInCalls.length
    return (
      <Link to="/progress" className="side-card achievement" aria-label="See your progress">
        <Memo mood={usedLast.length ? 'celebrating' : 'reminding'} size={120} />
        <p>
          {usedLast.length ? (
            <>
              You actually used {n} expression{n === 1 ? '' : 's'} in your last meeting!
            </>
          ) : (
            <>
              You’ve made {n} expression{n === 1 ? '' : 's'} yours in real meetings.
            </>
          )}
        </p>
        <span className="chev">
          <Icon name="chevron" size={18} />
        </span>
      </Link>
    )
  }
  return null
}

/** Bottom right of the dashboard: a learnt phrase to try out in the next meeting. */
function UseItCard() {
  const { state } = useStore()
  const learnt = state.phrases.filter((p) => p.status === 'learnt')
  // Multi-word expressions not yet heard in a real meeting come first; single words last.
  const rank = (p: (typeof learnt)[number]) => (p.usedIn.length ? 2 : 0) + (p.text.trim().includes(' ') ? 0 : 1)
  const pool = [...learnt].sort((a, b) => rank(a) - rank(b))
  const [i, setI] = useState(0)
  if (pool.length === 0)
    return (
      <section className="side-card use-it">
        <p className="eyebrow">For your next meeting</p>
        <p className="muted">Once you learn a phrase, I’ll suggest one here to try out in a real meeting.</p>
      </section>
    )
  const p = pool[i % pool.length]
  const orig = originalOf(p)
  return (
    <section className="side-card use-it" aria-live="polite">
      <Memo mood="encouraging" size={84} className="corner" />
      <p className="eyebrow">For your next meeting</p>
      <h3>Use this phrase in your next meeting</h3>
      <p className="use-phrase" key={p.id}>“{p.text}”</p>
      {orig && (
        <p className="muted small">
          Instead of <s>{orig}</s>
        </p>
      )}
      <p className="muted small">You’ve learnt it. Say it once in a real meeting and I’ll mark it as yours.</p>
      {pool.length > 1 && (
        <button className="link use-next" onClick={() => setI(i + 1)}>
          <Icon name="refresh" size={15} /> Another phrase
        </button>
      )}
    </section>
  )
}
