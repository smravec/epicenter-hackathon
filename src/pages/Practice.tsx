import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useNow, useStore } from '../store'
import { usePractice } from '../practice'
import { Empty, PageHeader, relTime } from '../components'
import { PhraseRow } from '../phrases'
import { Icon } from '../icons'
import { isStudyDay, nextSession } from '../lib/schedule'
import { MAX_NEW, planSession } from '../lib/session'
import type { Phrase } from '../types'

// The analysis handoff's default: show the five highest-priority new phrases first.
const TOP = 5

export default function Practice() {
  const { state } = useStore()
  const { open } = usePractice()
  const now = useNow()
  const s = state.settings
  const plan = planSession(state.phrases, now, s)
  const inSession = new Set(plan.session.map((p) => p.id))
  const queued = plan.fresh.filter((p) => !inSession.has(p.id))
  const waiting = plan.due.filter((p) => !inSession.has(p.id))
  const [showAll, setShowAll] = useState(false)
  const next = nextSession(now, s)
  const today = isStudyDay(now, s) || s.days.length === 0
  const total = plan.due.length + plan.later.length + plan.fresh.length

  return (
    <>
      <PageHeader
        mood={plan.due.length ? 'reminding' : 'practising'}
        title="Let’s make it stick"
        sub={`Each session repeats the expressions that are due, then adds up to ${MAX_NEW} new ones from the top of your list. I bring every expression back just before you’d forget it.`}
      >
        {total > 0 && (
          <button className="btn primary lg" onClick={() => open()}>
            <Icon name="mic" size={20} /> Start session
          </button>
        )}
      </PageHeader>

      {total > 0 && (
        <div className="stat-strip">
          <div>
            <strong>{plan.session.length}</strong>
            <span>in the next session</span>
          </div>
          <div>
            <strong>{plan.due.length}</strong>
            <span>due for repetition</span>
          </div>
          <div>
            <strong>{plan.later.length}</strong>
            <span>coming up</span>
          </div>
          <p className="muted small">
            {s.paused ? 'Reminders paused. ' : today ? 'Today is a study day. ' : 'Today is a day off, but you can still practise. '}
            {!s.paused && next && `Next session ${next.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })}. `}
            <Link to="/settings">Change schedule</Link>
          </p>
        </div>
      )}

      {total === 0 ? (
        <Empty>
          {state.analysis.status === 'running'
            ? 'I’m reading your meetings…'
            : state.transcripts.length
              ? 'Nothing to practise right now. Add another meeting or an expression of your own.'
              : 'Add a meeting and I’ll find expressions to practise.'}{' '}
          <Link to={state.transcripts.length ? '/vocabulary' : '/meetings'}>{state.transcripts.length ? 'Open vocabulary' : 'Go to meetings'}</Link>
        </Empty>
      ) : (
        <>
          <Group
            title="Next session"
            hint={plan.session.length ? `${plan.session.length} of up to ${s.perSession}` : undefined}
            empty={plan.later.length ? `All caught up. The next expression comes back ${relTime(plan.later[0].nextDue ?? now, now)}.` : 'All caught up.'}
            items={plan.session}
            now={now}
          />
          {waiting.length > 0 && <Group title="Due after this session" hint={`over the ${s.perSession}-expression limit`} items={waiting} now={now} />}
          {plan.later.length > 0 && <Group title="Coming up" items={plan.later} now={now} />}
          {queued.length > 0 && (
            <Group
              title="New, waiting their turn"
              hint={`highest priority first · ${MAX_NEW} join each session`}
              items={showAll ? queued : queued.slice(0, TOP)}
              now={now}
              footer={
                queued.length > TOP && (
                  <button className="btn link show-all" onClick={() => setShowAll(!showAll)}>
                    {showAll ? `Show top ${TOP} only` : `Show all ${queued.length}`}
                  </button>
                )
              }
            />
          )}
        </>
      )}
    </>
  )
}

function Group({ title, hint, items, now, empty, footer }: { title: string; hint?: string; items: Phrase[]; now: number; empty?: string; footer?: ReactNode }) {
  return (
    <section className="group">
      <h2 className="group-title">
        {title} {hint && <span className="muted small">{hint}</span>}
      </h2>
      {items.length === 0 ? (
        <p className="muted small">{empty}</p>
      ) : (
        <ul className="card list-card">
          {items.map((p) => (
            <PhraseRow key={p.id} p={p} now={now} />
          ))}
        </ul>
      )}
      {footer}
    </section>
  )
}
