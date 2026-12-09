import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { useLocation } from 'react-router-dom'
import { SAMPLE_FILES, useStore } from '../store'
import { loadSampleData } from '../lib/samples'
import { callSpeakers, parseTranscript, trackedSpeaker } from '../lib/parse'
import { Empty, PageHeader } from '../components'
import type { Phrase, Transcript } from '../types'
import { isAnalysisConfigured } from '../lib/ai'
import { improvementsFor, translateImprovements, translationKey, type Improvement } from '../lib/improvements'
import { NATIVE_LANGUAGES, phraseInNative } from '../lib/sentences'
import { FINAL, dismissBot, leaveBot, sendBot, startPolling, useMeetBots, type MeetBot } from '../meetbot'

const SAMPLES = SAMPLE_FILES

export default function Calls() {
  const { state, dispatch } = useStore()
  // The dashboard links here with the meeting to open.
  const location = useLocation() as { state?: { open?: string } | null }
  const [open, setOpen] = useState<string | null>(location.state?.open ?? null)
  const [paste, setPaste] = useState('')
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)
  const [adding, setAdding] = useState(false)
  const [dragging, setDragging] = useState(false)

  const add = (raw: string, fileName: string) => {
    const parsed = parseTranscript(raw, fileName)
    if (parsed.lines.length === 0) {
      setError(`No speaker lines found in ${fileName}. Expected lines like "Name  00:01:02" followed by text.`)
      return
    }
    setError('')
    const isSample = SAMPLES.includes(fileName)
    dispatch({ type: 'addTranscript', transcript: { ...parsed, id: crypto.randomUUID(), uploadedAt: Date.now(), consent: isSample || consent } })
    setAdding(false)
  }

  const onFiles = async (files: FileList | null) => {
    for (const f of Array.from(files ?? [])) add(await f.text(), f.name)
  }

  const loadSample = async (name: string) => add(await (await fetch(`samples/${name}`)).text(), name)
  // All demo calls, then a simulated practice history for the top phrases so the Study list isn't empty.
  const loadDemo = () => {
    setAdding(false)
    return loadSampleData(state, dispatch)
  }
  const loaded = new Set(state.transcripts.map((t) => t.fileName))

  return (
    <>
      <PageHeader title="Meetings" />

      {/* Adding a transcript by hand: click for the dialog, or drop .txt files straight onto the bar. */}
      <div
        className={dragging ? 'add-bar dragging' : 'add-bar'}
        role="button"
        tabIndex={0}
        onClick={() => setAdding(true)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setAdding(true))}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          onFiles(e.dataTransfer.files)
        }}
      >
        <span className="add-bar-icon" aria-hidden="true">
          <Icon name="plus" size={22} />
        </span>
        <span className="add-bar-text">
          <strong>Add a meeting transcript manually</strong>
          <span className="muted small">Drop a .txt export here, or click to upload or paste one</span>
        </span>
        <span className="add-bar-cta">Add transcript</span>
      </div>

      <p className="calls-count muted small">
        {state.transcripts.length} meeting{state.transcripts.length === 1 ? '' : 's'} · Memo reads each one for places where a stronger expression would have fit
      </p>

      {adding && (
        <Modal title="Add a meeting transcript" onClose={() => setAdding(false)}>
          <section className="panel upload">
            <label className="drop">
              <input type="file" accept=".txt,.md,.vtt,text/plain" multiple onChange={(e) => onFiles(e.target.files)} />
              <strong>Upload transcripts</strong>
              <span className="muted">.txt export from Read.ai, one or more files</span>
            </label>
            <div className="paste">
              <textarea placeholder="…or paste a transcript here" value={paste} onChange={(e) => setPaste(e.target.value)} rows={4} />
              <button
                disabled={!paste.trim()}
                onClick={() => {
                  add(paste, `Pasted ${new Date().toLocaleTimeString()}`)
                  setPaste('')
                }}
              >
                Add pasted transcript
              </button>
            </div>
            <label className="consent">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>
                The speakers in these calls agreed to them being analyzed. <span className="muted">Calls without consent are never sent to the AI.</span>
              </span>
            </label>
            <div className="samples">
              <span className="muted">Demo meetings (AI-written):</span>
              <button onClick={loadDemo} title="Loads all demo calls and gives the top phrases a simulated practice history">
                Load demo data
              </button>
              {SAMPLES.map((s, i) => (
                <button key={s} className="ghost" disabled={loaded.has(s)} onClick={() => loadSample(s)}>
                  {loaded.has(s) ? '✓ ' : '+ '}Call {i + 1}
                </button>
              ))}
            </div>
            {error && <p className="error">{error}</p>}
          </section>
        </Modal>
      )}

      {state.transcripts.length === 0 ? (
        <Empty>No meetings yet. Upload a transcript or load the demo meetings.</Empty>
      ) : (
        <section className="panel">
          <table className="calls">
            <thead>
              <tr>
                <th className="expand-col" aria-label="Details" />
                <th>Call</th>
                <th>Speaker to track</th>
                <th className="num">Your turns</th>
                <th className="num">Weak spots</th>
                <th className="num" title="Expressions from your study plan that you used in this meeting">
                  Study phrases used
                </th>
                <th />
              </tr>
            </thead>
            <tbody>
              {[...state.transcripts].reverse().map((t) => (
                <CallRow key={t.id} t={t} open={open === t.id} onToggle={() => setOpen(open === t.id ? null : t.id)} />
              ))}
            </tbody>
          </table>
        </section>
      )}

      <MeetBotPanel />
    </>
  )
}

/** A dialog over the page; Escape or a click outside closes it. */
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div className="confirm-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-head">
          <h2 id="modal-title">{title}</h2>
          <button className="link modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

function CallRow({ t, open, onToggle }: { t: Transcript; open: boolean; onToggle: () => void }) {
  const { state, dispatch } = useStore()
  const speakers = callSpeakers(t)
  const speaker = trackedSpeaker(t, state.learner)
  const mine = speaker ? t.lines.filter((l) => l.speaker === speaker) : []
  const [tab, setTab] = useState<'improve' | 'plan' | 'transcript'>('improve')
  const weak = state.phrases.flatMap((p) => (p.status === 'rejected' ? [] : p.occurrences.filter((o) => o.transcriptId === t.id).map((o) => ({ ...o, better: p.text }))))
  const used = state.phrases.flatMap((p) => p.usedIn.filter((u) => u.transcriptId === t.id).map(() => p.text))

  return (
    <>
      <tr className={open ? 'row open' : 'row'} onClick={onToggle}>
        <td className="expand-col">
          <button
            className="expand-btn"
            aria-expanded={open}
            aria-label={open ? `Hide details of ${t.title}` : `Show details of ${t.title}`}
            onClick={(e) => {
              e.stopPropagation()
              onToggle()
            }}
          >
            <Icon name="chevron" size={18} />
          </button>
        </td>
        <td>
          <strong>{t.title}</strong>
          <div className="muted small">{t.date || t.fileName}</div>
        </td>
        <td className="small" onClick={(e) => e.stopPropagation()}>
          <select
            className={speaker ? 'call-speaker' : 'call-speaker missing'}
            aria-label={`Speaker to analyze in ${t.title}`}
            title="Whose speech to analyze in this call. Only this person's turns feed the study list."
            value={speaker}
            onChange={(e) => dispatch({ type: 'setCallSpeaker', id: t.id, speaker: e.target.value })}
          >
            {!speaker && <option value="">Choose a speaker…</option>}
            {speakers.map((name) => (
              <option key={name} value={name}>
                {name}
                {name === state.learner ? ' (from Settings)' : ''}
              </option>
            ))}
          </select>
        </td>
        <td className="num">{mine.length}</td>
        <td className="num">{weak.length || '—'}</td>
        <td className="num" title={used.length ? `Used in this meeting: ${used.join(', ')}` : 'None of your study phrases yet'}>
          {used.length ? <span className="pill good">{used.length}</span> : '—'}
        </td>
        <td className="num">
          <button
            className="link danger remove-btn"
            onClick={(e) => {
              e.stopPropagation()
              if (confirm(`Remove "${t.title}"?`)) dispatch({ type: 'removeTranscript', id: t.id })
            }}
          >
            <Icon name="trash" size={16} /> Remove
          </button>
        </td>
      </tr>
      {open && (
        <tr className="detail">
          <td colSpan={7}>
            <div className="segmented call-tabs" role="tablist">
              {(['improve', 'plan', 'transcript'] as const).map((k) => (
                <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                  {k === 'improve' ? 'Improvements' : k === 'plan' ? 'Added to study plan' : 'Transcript'}
                </button>
              ))}
            </div>
            {tab !== 'transcript' ? (
              <CallImprovements t={t} speaker={speaker} view={tab} />
            ) : (
            <div className="transcript">
              {t.lines.map((l, i) => {
                const isMe = !!speaker && l.speaker === speaker
                return (
                  <div key={i} className={isMe ? 'turn me' : 'turn'}>
                    <span className="who">
                      {l.speaker} <span className="muted">{l.time}</span>
                    </span>
                    <span>{isMe ? highlight(l.text, weak, used) : l.text}</span>
                  </div>
                )
              })}
            </div>
            )}
          </td>
        </tr>
      )}
    </>
  )
}

// Whether the server has an Anthropic key (the AI analysis itself can be off; translations only need the key).
let configuredOnce: Promise<boolean> | null = null
function useServerConfigured() {
  const [configured, setConfigured] = useState<boolean | null>(null)
  useEffect(() => {
    ;(configuredOnce ??= isAnalysisConfigured()).then(setConfigured)
  }, [])
  return configured
}

const STATUS_LABEL = { new: 'new', active: 'in practice', learnt: 'learnt', rejected: 'removed' } as const

/** The tracked speaker's sentences worth improving in this call, and the phrases to learn from them, in English and the mother tongue. */
function CallImprovements({ t, speaker, view }: { t: Transcript; speaker: string; view: 'improve' | 'plan' }) {
  const { state, dispatch } = useStore()
  const configured = useServerConfigured()
  const native = state.settings.native
  const nativeName = NATIVE_LANGUAGES[native]
  const items = improvementsFor(t, state)
  const tr = (i: Improvement) => (i.improved ? state.translations?.[translationKey(native, i.improved)] : undefined)
  const missing = items.filter((i) => i.improved && !tr(i))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const asked = useRef(new Set<string>())

  const request = async () => {
    setBusy(true)
    setError('')
    try {
      dispatch({ type: 'addTranslations', entries: await translateImprovements(native, missing) })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  // Translate once per call and language when the server has a key; failures wait for Retry.
  const sig = `${native}|${missing.map((i) => i.id).join(',')}`
  useEffect(() => {
    if (!configured || !missing.length || busy || asked.current.has(sig)) return
    asked.current.add(sig)
    request()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured, sig])

  if (!speaker) return <p className="muted small">Choose a speaker for this call to see what to improve.</p>
  if (!items.length) return <p className="muted small">Nothing to improve in {speaker}'s turns in this call.</p>

  const phrases = [...new Map(items.flatMap((i) => i.fixes.map((f) => [f.phrase.id, f.phrase] as const))).values()]
  const nativeOf = (p: (typeof phrases)[number]) => phraseInNative(p, native) ?? items.map((i) => tr(i)?.phrases?.[p.text]).find(Boolean) ?? null
  const pending = (
    <span className="muted small">
      {busy ? (
        'Translating…'
      ) : error ? (
        <>
          {error}{' '}
          <button className="link inline-link" onClick={request}>
            Retry
          </button>
        </>
      ) : configured === false ? (
        'Sentence translation needs Claude: set ANTHROPIC_API_KEY on the server.'
      ) : (
        '…'
      )}
    </span>
  )

  return (
    <div className="improvements">
      {view === 'improve' && (
      <section>
        <h3>
          Sentences worth improving <span className="muted small">{items.length} · {speaker}</span>
        </h3>
        <ol className="improve-list">
          {items.map((i) => {
            return (
              <li key={i.id} className="rewrite">
                {i.time && <span className="src">{i.time}</span>}
                <p>
                  <span className="tag">You said</span>
                  <q>{highlight(i.original, i.fixes.map((f) => ({ weak: f.weak, better: f.phrase.text })), [])}</q>
                </p>
                <p>
                  <span className="tag">Better</span>
                  {i.improved ? (
                    <q>{highlight(i.improved, [], i.fixes.map((f) => f.phrase.text))}</q>
                  ) : (
                    <span className="muted">Use {i.fixes.map((f) => `“${f.phrase.text}”`).join(', ')} here.</span>
                  )}
                </p>
              </li>
            )
          })}
        </ol>
      </section>
      )}
      {view === 'plan' && (
      <section>
        <h3>
          Added to your study plan from this call <span className="muted small">{phrases.length}</span>
        </h3>
        <table className="phrase-table">
          <thead>
            <tr>
              <th>English</th>
              <th>{nativeName}</th>
              <th className="num">In this call</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {phrases.map((p) => (
              <PhraseRow key={p.id} p={p} nativeText={nativeOf(p)} pending={pending} count={items.filter((i) => i.fixes.some((f) => f.phrase.id === p.id)).length} />
            ))}
          </tbody>
        </table>
      </section>
      )}
    </div>
  )
}

/** One phrase in a call's table; Edit changes the English phrase and its mother-tongue form in place. */
function PhraseRow({ p, nativeText, pending, count }: { p: Phrase; nativeText: string | null; pending: ReactNode; count: number }) {
  const { state, dispatch } = useStore()
  const native = state.settings.native
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(p.text)
  const [nat, setNat] = useState(nativeText ?? '')
  const start = () => {
    setText(p.text)
    setNat(nativeText ?? '')
    setEditing(true)
  }
  const save = () => {
    if (text.trim()) dispatch({ type: 'editPhrase', id: p.id, text, native: nat })
    setEditing(false)
  }
  const status = <span className={p.status === 'learnt' ? 'pill good' : p.status === 'active' ? 'pill accent' : 'pill'}>{STATUS_LABEL[p.status]}</span>

  if (editing)
    return (
      <tr className="editing">
        <td colSpan={2}>
          <form
            className="phrase-edit"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
            onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
          >
            <input autoFocus aria-label="Phrase in English" value={text} onChange={(e) => setText(e.target.value)} />
            <input aria-label={`Phrase in ${NATIVE_LANGUAGES[native]}`} lang={native} placeholder={NATIVE_LANGUAGES[native]} value={nat} onChange={(e) => setNat(e.target.value)} />
            <button disabled={!text.trim()}>Save</button>
            <button type="button" className="ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </form>
          {p.status !== 'new' && text.trim() !== p.text && <p className="muted small">Changing the English phrase restarts the memory for any new words in it.</p>}
        </td>
        <td className="num">{count}×</td>
        <td>{status}</td>
        <td />
      </tr>
    )
  return (
    <tr>
      <td>
        <strong>{p.text}</strong>
        {p.edited && (
          <div className="muted small" title="Changed by hand">
            found as “{p.edited.from}”
          </div>
        )}
      </td>
      <td lang={native}>{nativeText ?? pending}</td>
      <td className="num">{count}×</td>
      <td>{status}</td>
      <td className="num nowrap">
        <button className="link" onClick={start}>
          Edit
        </button>{' '}
        <button className="link danger" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'rejected' })} title="Take this phrase out of your study list">
          Remove
        </button>
      </td>
    </tr>
  )
}

function highlight(text: string, weak: { weak: string; better: string }[], good: string[]) {
  const marks: { w: string; tone: 'weak' | 'good'; better?: string }[] = [
    ...weak.map((w) => ({ w: w.weak, tone: 'weak' as const, better: w.better })),
    ...good.map((w) => ({ w, tone: 'good' as const })),
  ].filter((m) => m.w)
  if (!marks.length) return text
  const re = new RegExp(`(${marks.map((m) => m.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  return text.split(re).map((part, i) => {
    const m = marks.find((x) => x.w.toLowerCase() === part.toLowerCase())
    return m ? (
      <mark key={i} className={m.better ? `${m.tone} suggest` : m.tone} data-suggest={m.better} tabIndex={m.better ? 0 : undefined}>
        {part}
      </mark>
    ) : (
      part
    )
  })
}
const BOT_STATUS: Record<string, string> = {
  queued: 'Starting the bot…',
  pickup_delayed: 'Starting the bot (delayed)…',
  joining_call: 'Joining the call…',
  in_waiting_room: 'Waiting to be let in: click Admit for "Memo" in Meet',
  in_call_not_recording: 'In the call',
  in_call_recording: 'In the call',
  recording_paused: 'In the call',
  recording_resumed: 'In the call',
  transcribing: 'Left the call',
  completed: 'Left the call',
  failed: 'Failed',
}

function MeetBotPanel() {
  const bots = useMeetBots()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => startPolling(), [])

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await sendBot(url)
      setUrl('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel meetbot">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <input type="url" placeholder="Paste a Google Meet link, e.g. https://meet.google.com/abc-defg-hij" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button disabled={busy || !url.trim()}>{busy ? 'Sending…' : 'Send bot to call'}</button>
      </form>
      <p className="muted small">A bot called “Memo” asks to join the call. Admit it in Meet.</p>
      {error && <p className="error">{error}</p>}
      {bots.length > 0 && (
        <ul className="bots">
          {[...bots].reverse().map((b) => (
            <BotRow key={b.id} b={b} />
          ))}
        </ul>
      )}
    </section>
  )
}

function BotRow({ b }: { b: MeetBot }) {
  const done = FINAL.has(b.status)
  return (
    <li>
      <span className={b.status === 'failed' ? 'pill' : done ? 'pill' : 'pill accent'}>{b.code}</span>
      <span>
        {BOT_STATUS[b.status] ?? b.status}
        {b.error && <span className="error"> {b.error}</span>}
      </span>
      {done ? (
        <button className="link muted" onClick={() => dismissBot(b.id)}>
          Dismiss
        </button>
      ) : (
        <button className="link danger" onClick={() => void leaveBot(b.id).catch(() => {})}>
          Make it leave
        </button>
      )}
    </li>
  )
}
