import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadSampleData } from '../lib/samples'
import { activityByDay, dayKey } from '../lib/activity'
import { CHALLENGE_PHRASE } from '../lib/demo'
import { useNow, useStore } from '../store'
import { usePractice } from '../practice'
import { callStats, journey, kindOf, latestCall, originalOf, priorityLevel } from '../lib/journey'
import Memo from '../Memo'
import { Icon, type IconName } from '../icons'

export default function Home() {
  const { state, dispatch } = useStore()
  // A new dashboard starts with the sample meetings, so there's something to explore right away.
  useEffect(() => {
    if (state.transcripts.length === 0) loadSampleData(state, dispatch)
    // Dashboards made before the practice calendar existed get its sample history too.
    else if (!state.demoActivity) dispatch({ type: 'seedActivity' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.transcripts.length])
  const { open, openWith } = usePractice()
  const now = useNow()
  const j = journey(state)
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

        {/* On narrower screens the side column drops below everything, so the challenge also shows here, right under the hero. */}
        <UseItCard className="use-it-inline" />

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
        <UseItCard className="use-it-side" />
        <ActivityCard now={now} />
        <MeetingsCard />
        <Achievement />
      </aside>
    </div>
  )
}

export function JourneyCards() {
  const { state } = useStore()
  const j = journey(state)
  const cards: [string, IconName, number, string, string, string, string][] = [
    ['discover', 'sparkle', j.discoveries.length, 'New discoveries', j.latest ? 'From your latest meeting' : 'Add a meeting to start', '/vocabulary', 'discoveries'],
    ['backlog', 'bookmark', j.backlog.length, 'In your backlog', 'Waiting their turn', '/vocabulary', 'backlog'],
    ['active', 'refresh', j.active.length, 'In active study', 'Practising now', '/vocabulary', 'active'],
    ['yours', 'check', j.learnt.length, 'Made yours', `${j.usedInCalls.length} used in real meetings`, '/vocabulary', 'learnt'],
  ]
  return (
    <div className="journey">
      {cards.map(([k, icon, n, label, sub, to, tab]) => (
        <Link key={k} to={to} state={{ tab }} className={`journey-card ${k}`}>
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

/** How actively you study: the last five weeks, each day's circle bigger and brighter the more you practised. */
function ActivityCard({ now }: { now: number }) {
  const { state } = useStore()
  const byDay = activityByDay(state)
  const today = new Date(now)
  const y = today.getFullYear()
  const m = today.getMonth()
  // Five whole weeks, Monday first, ending with this week.
  const weekday = (today.getDay() + 6) % 7
  const first = new Date(y, m, today.getDate() - weekday - 28)
  const cells = Array.from({ length: 35 }, (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i))
  const max = Math.max(8, ...byDay.values())
  const count = (d: Date) => byDay.get(dayKey(d.getTime())) ?? 0
  const past = cells.filter((d) => d <= today)
  const studied = past.filter((d) => count(d) > 0).length
  const answers = past.reduce((a, d) => a + count(d), 0)
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  // Streak: days in a row with practice, ending today (or yesterday, if today hasn't started yet).
  let streak = 0
  for (let i = byDay.get(dayKey(now)) ? 0 : 1; ; i++) {
    if (!byDay.get(dayKey(new Date(y, m, today.getDate() - i).getTime()))) break
    streak++
  }
  return (
    <section className="side-card activity">
      <div className="activity-head">
        <div>
          <p className="eyebrow muted">Your practice</p>
          <h3>Last 5 weeks</h3>
          <p className="muted small">
            {fmt(cells[0])} – {fmt(cells[34])}
          </p>
        </div>
        {streak > 1 && (
          <span className="streak" title={`${streak} days in a row`}>
            🔥 {streak}-day streak
          </span>
        )}
      </div>
      <div className="cal" role="grid" aria-label="Practice per day this month">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={`h${i}`} className="cal-h" aria-hidden="true">
            {d}
          </span>
        ))}
        {cells.map((d) => {
          const n = count(d)
          const future = d > today
          const isToday = dayKey(d.getTime()) === dayKey(now)
          const t = Math.min(1, n / max)
          const size = n ? 12 + 18 * Math.sqrt(t) : 6
          const label = `${fmt(d)}: ${n ? `${n} answer${n === 1 ? '' : 's'}` : future ? 'not yet' : 'no practice'}`
          return (
            <span key={d.getTime()} className={`cal-day${isToday ? ' today' : ''}${future ? ' future' : ''}`} title={label} aria-label={label} role="gridcell">
              <span className="cal-dot" style={{ width: size, height: size, opacity: n ? 0.35 + 0.65 * t : 1 }} data-on={n > 0 || undefined} />
            </span>
          )
        })}
      </div>
      <p className="muted small">
        {studied ? (
          <>
            Practised on <strong>{studied}</strong> day{studied === 1 ? '' : 's'} · {answers} answers
          </>
        ) : (
          'No practice yet. Your first session will light up today.'
        )}
      </p>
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
/** A small game: take one learnt phrase into your next meeting. Using it in a real call makes it yours. */
function UseItCard({ className = '' }: { className?: string }) {
  const { state } = useStore()
  const learnt = state.phrases.filter((p) => p.status === 'learnt')
  const used = learnt.filter((p) => p.learntVia === 'call' || p.usedIn.length > 0)
  // Multi-word expressions not yet heard in a real meeting come first; single words last.
  const rank = (p: (typeof learnt)[number]) => (p.text.trim().toLowerCase() === CHALLENGE_PHRASE ? -1 : 0) + (p.usedIn.length ? 2 : 0) + (p.text.trim().includes(' ') ? 0 : 1)
  // The featured challenge phrase leads even while it is still in study: the challenge is to use it, not to learn it.
  const featured = state.phrases.find((p) => p.text.trim().toLowerCase() === CHALLENGE_PHRASE && p.status !== 'rejected' && p.status !== 'learnt')
  const pool = [...(featured ? [featured] : []), ...[...learnt].sort((a, b) => rank(a) - rank(b))]
  const [i, setI] = useState(0)
  // Before anything is learnt, the challenge still shows a sample phrase.
  const p = pool.length ? pool[i % pool.length] : null
  const text = p?.text ?? 'a top priority'
  const orig = p ? originalOf(p) : 'very important'
  const level = Math.floor(used.length / 3) + 1
  const toNext = 3 - (used.length % 3)
  return (
    <section className={`side-card use-it ${className}`} aria-live="polite">
      <Memo mood="celebrating" size={96} className="corner" />
      <p className="eyebrow">
        <span className="use-badge">🎯 Meeting challenge</span>
      </p>
      <h3>Use this phrase in your next meeting</h3>
      <div className="use-phrase-box" key={text}>
        <p className="use-phrase">“{text}”</p>
        {orig && (
          <p className="use-instead">
            instead of <s>{orig}</s>
          </p>
        )}
        <span className="use-xp" title="Earned when I hear you use it in a meeting">
          +50 XP
        </span>
      </div>
      <p className="use-cheer">You’ve got this! Say it once and I’ll mark it as yours 🏅</p>
      <div className="use-level">
        <div className="use-level-row">
          <strong>Level {level}</strong>
          <span className="muted small">
            {toNext} more to level {level + 1}
          </span>
        </div>
        <div className="use-track" role="progressbar" aria-valuemin={0} aria-valuemax={3} aria-valuenow={3 - toNext} aria-label={`Level ${level} progress`}>
          {[0, 1, 2].map((k) => (
            <span key={k} className={k < 3 - toNext ? 'on' : ''} />
          ))}
        </div>
        <p className="muted small">
          {used.length} of {learnt.length} learnt phrases used in real meetings
        </p>
      </div>
      {pool.length > 1 && (
        <button className="link use-next" onClick={() => setI(i + 1)}>
          <Icon name="refresh" size={15} /> Another phrase
        </button>
      )}
    </section>
  )
}
