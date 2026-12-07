import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useNow, useStore } from '../store'
import { Empty, PageHeader } from '../components'
import { PhraseRow } from '../phrases'
import { Icon } from '../icons'
import { STAGE_LABEL, byStage, type Stage } from '../lib/journey'

const TABS: Stage[] = ['discoveries', 'backlog', 'active', 'yours', 'removed']

const INTRO: Record<Stage, string> = {
  discoveries: 'Expressions I found in your meetings. Keep the ones that sound like you; the rest you can set aside.',
  backlog: 'Expressions you kept or added yourself. They join your sessions by priority, two new ones at a time.',
  active: 'In spaced repetition: each comes back just before you’d forget it.',
  yours: 'Your active vocabulary: finished drills, or, even better, used in a real meeting.',
  removed: 'Set aside. Restore any of them whenever you like.',
}

const EMPTY: Record<Stage, string> = {
  discoveries: 'No new discoveries. Add a meeting and I’ll look for expressions worth keeping.',
  backlog: 'Nothing saved yet. Keep a discovery or add your own expression above.',
  active: 'Nothing in active study yet. Answer an expression once in practice to start it.',
  yours: 'Nothing here yet. Expressions arrive once they stick, or the moment you use one in a meeting.',
  removed: 'Nothing set aside.',
}

export default function Vocabulary() {
  const { state, dispatch } = useStore()
  const now = useNow()
  const [params, setParams] = useSearchParams()
  const stages = byStage(state.phrases)
  const tab = (TABS as string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Stage) : 'discoveries'
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const items = stages[tab]

  return (
    <>
      <PageHeader mood="thinking" title="Words worth keeping" sub="Every expression from your meetings, from first discovery to made yours." />

      <form
        className="card add-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!text.trim()) return
          dispatch({ type: 'addManual', text, note })
          setText('')
          setNote('')
          setParams({ tab: 'backlog' })
        }}
      >
        <label className="sr-only" htmlFor="add-text">
          Expression
        </label>
        <input id="add-text" placeholder="Add an expression of your own, e.g. “to be on the same page”" value={text} onChange={(e) => setText(e.target.value)} />
        <label className="sr-only" htmlFor="add-note">
          Note
        </label>
        <input id="add-note" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn primary" disabled={!text.trim()}>
          <Icon name="plus" size={18} /> Add
        </button>
      </form>

      <div className="tabs" role="tablist" aria-label="Vocabulary stages">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? `tab on t-${t}` : `tab t-${t}`} onClick={() => setParams({ tab: t })}>
            {STAGE_LABEL[t]}
            <span className="tab-count" key={stages[t].length}>
              {stages[t].length}
            </span>
          </button>
        ))}
      </div>

      <p className="muted tab-intro">{INTRO[tab]}</p>

      {items.length === 0 ? (
        <Empty mood={tab === 'yours' ? 'encouraging' : 'thinking'}>{state.analysis.status === 'running' && tab === 'discoveries' ? 'I’m reading your meetings…' : EMPTY[tab]}</Empty>
      ) : (
        <ul className="card list-card" key={tab}>
          {items.map((p) => (
            <PhraseRow key={p.id} p={p} now={now} />
          ))}
        </ul>
      )}
    </>
  )
}
