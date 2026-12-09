import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useNow, useStore } from '../store'
import { ConfirmDialog, Empty, PageHeader, Quote } from '../components'
import { fixSentence, sentenceWith, weakIn } from '../lib/improvements'
import { formatGap } from '../lib/schedule'
import { journey } from '../lib/journey'
import { lookupPhrase, type Lookup } from '../lib/lookup'
import { memory, learnProgress } from '../lib/model'
import type { Phrase } from '../types'
import { phraseInNative } from '../lib/sentences'
import { languageName } from '../lib/languages'
import { Icon, type IconName } from '../icons'

// The analysis handoff's default: show the five highest-priority new phrases first.

const TYPE_LABEL_LOWER: Record<string, string> = {
  collocation: 'collocation',
  word_choice: 'word choice',
  precision: 'precision',
  vague_reference: 'vague reference',
  circumlocution: 'circumlocution',
  naturalness: 'naturalness',
}

type Tab = 'active' | 'discoveries' | 'backlog' | 'learnt'

export default function Study() {
  const { state, dispatch } = useStore()
  // The Home cards link here with the tab to open.
  const location = useLocation() as { state?: { tab?: Tab } | null }
  const removed = state.phrases.filter((p) => p.status === 'rejected')
  const [showRemoved, setShowRemoved] = useState(false)

  return (
    <>
      <PageHeader title="Vocabulary" />

      <AddExpression />

      <VocabTabs initial={location.state?.tab} />

      {removed.length > 0 && (
        <section className="rejected">
          <button className="link" onClick={() => setShowRemoved(!showRemoved)}>
            {showRemoved ? 'Hide' : 'Show'} {removed.length} removed from study plan
          </button>
          {showRemoved && (
            <ul className="list">
              {removed.map((p) => (
                <li key={p.id}>
                  <span>{p.text}</span>
                  <button className="link" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: p.attempts.length ? 'active' : 'new' })}>
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  )
}

/** One expression as listed on the Vocabulary page; the Meetings page reuses it for a call's study-plan tab. */
export function Row({ p, now }: { p: Phrase; now: number }) {
  const { state, dispatch } = useStore()
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const isNew = p.status === 'new'
  const learnt = p.status === 'learnt'
  const mem = isNew ? null : memory(state.model, p.text, now)
  const right = p.attempts.filter((a) => a.correct).length
  const native = phraseInNative(p, state.settings.native)
  // How often Memo heard you say the weaker wording where this expression would have fit, across all uploaded calls.
  const noticed = p.occurrences.length
  // How often you then used it yourself in a meeting.
  const used = p.usedIn.length
  // Only a learnt phrase shows 100%; one still in study tops out at 99%.
  const pct = learnt ? 100 : isNew ? 0 : Math.min(99, Math.round(learnProgress(state.model, p.text, state.settings) * 100))

  return (
    <li className="study-row">
      <div className="row-main">
        {/* Unfolds where the expression was heard, its examples and practice history. */}
        {p.ai || p.occurrences.length > 0 || p.attempts.length > 0 || p.examples?.length ? (
          <button className={`expand-btn${open ? ' open' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} details of “${p.text}”`}>
            <Icon name="chevron" size={16} />
          </button>
        ) : (
          <span />
        )}
        <div className="grow">
          <div className="title-row">
            <strong>{p.text}</strong>
            {native && (
              <span className="phrase-native" lang={state.settings.native} title={`In ${languageName(state.settings.native)}`}>
                {native}
              </span>
            )}
            {p.ai && <span className="pill">{TYPE_LABEL_LOWER[p.ai.improvementType] ?? p.ai.improvementType}</span>}
            {p.source === 'manual' && <span className="pill">added by hand</span>}
          </div>
          <div className="muted small">
            {isNew ? (
              p.ai ? (
                <>
                  {p.ai.sense} · <span lang={state.settings.native}>{p.ai.nativeMeaning}</span> · instead of “{p.ai.originalExpression}”
                </>
              ) : p.source === 'manual' ? (
                p.why ?? 'Not practised yet'
              ) : (
                `instead of “${p.occurrences[0]?.weak ?? '—'}”`
              )
            ) : (
              <>
                {p.attempts.length ? `${right}/${p.attempts.length} correct` : 'No attempts yet'}
                {mem && ` · weakest word “${mem.word}”: ${Math.round(mem.p * 100)}% recall, half-life ${formatGap(mem.halfLifeMs)}`}
              </>
            )}
          </div>
        </div>
        <span className="noticed" title={`In your meetings, this expression might have been used ${noticed} time${noticed === 1 ? '' : 's'} instead of a weaker wording`}>
          <strong>{noticed}×</strong>
          <span>might have been used</span>
        </span>
        <span className={`noticed used-count${used ? ' on' : ''}`} title={used ? `You used it successfully in ${used} meeting${used === 1 ? '' : 's'}` : 'Not heard in your meetings yet'}>
          <strong>{used}×</strong>
          <span>used in your meetings</span>
        </span>
        <span className={`phrase-progress${pct >= 100 ? ' done' : ''}`} title={`${pct}% of the way to learnt`} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.text}: ${pct}% learnt`}>
          <span className="track">
            <span className="fill" style={{ width: `${Math.max(pct, isNew ? 0 : 4)}%` }} />
          </span>
          <span className="pct">{pct}%</span>
        </span>
        <button className="link danger remove-btn" onClick={() => setConfirming(true)} hidden={learnt}>
          <Icon name="trash" size={16} /> Remove from study plan
        </button>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Remove from your study plan?"
          body={
            <>
              <p>
                “<strong>{p.text}</strong>” won’t come up in practice any more.
              </p>
              <p className="small">You can bring it back from “Removed from study plan” at the bottom of this page.</p>
            </>
          }
          confirm="Remove"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            dispatch({ type: 'setStatus', id: p.id, status: 'rejected' })
          }}
        />
      )}
      {open && <Details p={p} />}
    </li>
  )
}

/** Where the weaker wording was said, with the call, its date and time, and how BetterSaid would put it. */
function Details({ p }: { p: Phrase }) {
  const { state } = useStore()
  const [all, setAll] = useState(false)
  const last = p.attempts.at(-1)
  const a = p.ai
  const shown = all ? p.occurrences : p.occurrences.slice(0, 2)
  return (
    <div className="row-details">
      {p.occurrences.length === 0 && <p className="small muted">{p.source === 'manual' ? 'Added by hand, not found in a meeting yet.' : 'Not found in a meeting.'}</p>}
      {shown.map((o, i) => {
        const t = state.transcripts.find((x) => x.id === o.transcriptId)
        const guess = a ? a.originalExpression : o.weak
        const said = a && o.quote.includes(a.originalSentence) ? a.originalSentence : sentenceWith(o.quote, weakIn(p, o.quote, guess))
        const weak = weakIn(p, said, guess)
        const better = fixSentence(p, said, weak)
        return (
          <div className="said-card" key={`${o.transcriptId}-${o.time}-${i}`}>
            <div className="said-meta">
              <Icon name="video" size={16} />
              {t ? (
                <Link to="/meetings" state={{ open: t.id }} className="said-call">
                  {t.title}
                </Link>
              ) : (
                <span className="muted">Removed call</span>
              )}
              {t?.date && <span className="small">{t.date}</span>}
              {o.time && <span className="small">at {o.time}</span>}
            </div>
            <p className="said-line">
              <span className="tag">You said</span>
              <Quote text={said} mark={weak} />
            </p>
            {better && (
              <p className="said-line">
                <span className="tag good">BetterSaid</span>
                <Quote text={better} mark={p.text} tone="good" />
              </p>
            )}
          </div>
        )
      })}
      {p.occurrences.length > 2 && (
        <button className="link show-all" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${p.occurrences.length} times you said it`}
        </button>
      )}
      {a ? <p className="small">{a.explanation}</p> : p.why && <p className="small muted">{p.why}</p>}
      {p.examples && (
        <ul className="lookup-examples small">
          {p.examples.map((e, k) => (
            <li key={k}>
              <span>{e.english}</span>
              {e.native && <span className="muted">{e.native}</span>}
            </li>
          ))}
        </ul>
      )}
      {a && (
        <dl className="rationales small">
          <dt>Domain {a.scores.domain}/10</dt>
          <dd>{a.rationales.domain}</dd>
          <dt>Frequency {a.scores.frequency}/10</dt>
          <dd>{a.rationales.frequency}</dd>
          <dt>Improvement {a.scores.improvement}/10</dt>
          <dd>{a.rationales.improvement}</dd>
        </dl>
      )}
      {last?.said && (
        <p className="said small">
          Last answer {last.correct ? '✓' : '✗'} “{last.said}”
        </p>
      )}
    </div>
  )
}

/** Type an expression, look it up (translation, meaning, examples), then add it to the study plan. */
function AddExpression() {
  const { state, dispatch } = useStore()
  const native = state.settings.native
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [found, setFound] = useState<Lookup | null>(null)
  const exists = state.phrases.find((p) => p.status !== 'rejected' && p.text.trim().toLowerCase() === (found?.phrase ?? text).trim().toLowerCase())

  const look = async () => {
    if (!text.trim()) return
    setBusy(true)
    setError('')
    setFound(null)
    try {
      setFound(await lookupPhrase(text, native))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  const add = (withLookup: boolean) => {
    const phrase = (withLookup && found?.phrase) || text.trim()
    dispatch({ type: 'addManual', text: phrase, note: withLookup ? found?.meaning : undefined, translation: withLookup ? found?.translation || undefined : undefined, examples: withLookup ? found?.examples : undefined })
    setText('')
    setFound(null)
    setError('')
  }

  return (
    <section className="panel add-expression">
      <form
        className="add"
        onSubmit={(e) => {
          e.preventDefault()
          look()
        }}
      >
        <input
          placeholder="Add an expression, e.g. “to be on the same page”"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setFound(null)
            setError('')
          }}
        />
        <button disabled={!text.trim() || busy}>
          <Icon name="eye" size={18} /> {busy ? 'Looking up…' : 'Look up'}
        </button>
      </form>

      {error && (
        <div className="lookup-card lookup-error">
          <p className="muted small">Couldn’t look it up: {error}</p>
          <div className="lookup-actions">
            <button className="ghost" onClick={() => setError('')}>
              Cancel
            </button>
            <button onClick={() => add(false)}>
              <Icon name="plus" size={18} /> Add to study plan anyway
            </button>
          </div>
        </div>
      )}

      {found && (
        <div className="lookup-card" aria-live="polite">
          <div className="lookup-head">
            <div>
              <h3>{found.phrase}</h3>
              {found.translation && (
                <p className="lookup-tr" lang={native}>
                  {found.translation}
                </p>
              )}
            </div>
            <span className="pill">{found.source === 'ai' ? 'by Claude' : 'dictionary'}</span>
          </div>
          {found.meaning && <p className="muted">{found.meaning}</p>}
          {found.examples.length > 0 && (
            <>
              <p className="eyebrow lookup-ex-title">Examples</p>
              <ul className="lookup-examples">
                {found.examples.map((e, k) => (
                  <li key={k}>
                    <span>{e.english}</span>
                    {e.native && (
                      <span className="muted small" lang={native}>
                        {e.native}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="lookup-actions">
            <button className="ghost" onClick={() => setFound(null)}>
              Cancel
            </button>
            <button onClick={() => add(true)} disabled={!!exists}>
              <Icon name="plus" size={18} /> {exists ? 'Already in your study plan' : 'Add to study plan'}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

/** The four vocabulary lists as tabs. `only` narrows them, e.g. to one meeting's expressions. */
export function VocabTabs({ initial, only, label = 'Vocabulary' }: { initial?: Tab; only?: (p: Phrase) => boolean; label?: string }) {
  const { state } = useStore()
  const now = useNow()
  const [tab, setTab] = useState<Tab>(initial ?? 'active')
  const j = journey(state)
  const keep = (ps: Phrase[]) => (only ? ps.filter(only) : ps)

  const tabs: { id: Tab; label: string; icon: IconName; items: Phrase[]; empty: string }[] = [
    {
      id: 'active',
      label: 'In active study',
      icon: 'refresh',
      items: keep([...j.active].sort((a, b) => (a.nextDue ?? 0) - (b.nextDue ?? 0))),
      empty: only ? 'None of this meeting’s expressions are in study yet.' : 'Nothing in study yet. Start a session and the top new expressions join.',
    },
    {
      id: 'discoveries',
      label: 'New discoveries',
      icon: 'sparkle',
      items: keep(j.discoveries),
      empty: only ? 'No new discoveries from this meeting.' : j.latest ? 'Nothing new in your latest meeting.' : 'Add a meeting and Memo will find expressions worth keeping.',
    },
    { id: 'backlog', label: 'Backlog', icon: 'bookmark', items: keep(j.backlog), empty: only ? 'Nothing from this meeting in the backlog.' : 'Your backlog is empty.' },
    {
      id: 'learnt',
      label: 'Learnt',
      icon: 'check',
      items: keep([...j.learnt].sort((a, b) => (b.learntAt ?? 0) - (a.learntAt ?? 0))),
      empty: only ? 'None of this meeting’s expressions are learnt yet.' : 'No learnt expressions yet. Keep practising!',
    },
  ]
  const current = tabs.find((t) => t.id === tab)!

  return (
    <>
      <div className="vocab-tabs" role="tablist" aria-label={label}>
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`vocab-tab tab-${t.id}${tab === t.id ? ' on' : ''}`} onClick={() => setTab(t.id)}>
            <Icon name={t.icon} size={17} />
            {t.label}
            <span className="vocab-tab-count">{t.items.length}</span>
          </button>
        ))}
      </div>

      <section className="group" role="tabpanel" aria-label={current.label}>
        {current.items.length === 0 ? (
          <Empty>{state.analysis.status === 'running' ? 'Memo is reading your meetings…' : current.empty}</Empty>
        ) : (
          <section className="panel">
            <ul className="rows">
              {current.items.map((p) => (
                <Row key={p.id} p={p} now={now} />
              ))}
            </ul>
          </section>
        )}
      </section>
    </>
  )
}
