import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons'
import { useLocation } from 'react-router-dom'
import { SAMPLE_FILES, useStore } from '../store'
import { loadSampleData } from '../lib/samples'
import { callSpeakers, parseTranscript, trackedSpeaker } from '../lib/parse'
import { Empty, PageHeader } from '../components'
import type { Phrase, Transcript } from '../types'
import { aiSwap, improvementsFor } from '../lib/improvements'
import { VocabTabs } from './Study'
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
        <td className="small speaker-cell" onClick={(e) => e.stopPropagation()}>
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
        <td className="num" data-label="Your turns">{mine.length}</td>
        <td className="num" data-label="Weak spots">{weak.length || '—'}</td>
        <td className="num" data-label="Study phrases used" title={used.length ? `Used in this meeting: ${used.join(', ')}` : 'None of your study phrases yet'}>
          {used.length ? <span className="pill good">{used.length}</span> : '—'}
        </td>
        <td className="num remove-cell">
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

/** A call's tabs: the tracked speaker's sentences worth improving, or the call's expressions in the study plan. */
function CallImprovements({ t, speaker, view }: { t: Transcript; speaker: string; view: 'improve' | 'plan' }) {
  const { state } = useStore()
  const items = improvementsFor(t, state)

  // The study-plan tab lists this call's expressions exactly as the Vocabulary page does.
  // The study-plan tab shows this call's expressions in the same four tabs as the Vocabulary page.
  if (view === 'plan') {
    const inCall = (p: Phrase) => p.occurrences.some((o) => o.transcriptId === t.id) || p.usedIn.some((u) => u.transcriptId === t.id)
    return (
      <section className="call-plan">
        <VocabTabs only={inCall} label={`Expressions from ${t.title}`} />
      </section>
    )
  }
  if (!speaker) return <p className="muted small">Choose a speaker for this call to see what to improve.</p>
  if (!items.length) return <p className="muted small">Nothing to improve in {speaker}'s turns in this call.</p>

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
                  <q>{diffMarks(i.original, i.improved, 'weak', i.fixes.flatMap((f) => [f.weak, f.phrase.ai?.originalExpression ?? '', aiSwap(f.phrase)?.from ?? '']))}</q>
                </p>
                <p>
                  <span className="tag">Better</span>
                  <q>{diffMarks(i.improved, i.original, 'good', i.fixes.flatMap((f) => [f.phrase.text, aiSwap(f.phrase)?.to ?? '']))}</q>
                </p>
              </li>
            )
          })}
        </ol>
      </section>
      )}
    </div>
  )
}

/**
 * Marks the words of `text` that are not in `other` (a word-by-word longest common subsequence):
 * in "You said" the replaced wording is struck out, in "Better" the new wording is green.
 */
function diffMarks(text: string, other: string, tone: 'weak' | 'good', whole: string[] = []) {
  const parts = text.split(/(\s+)/)
  const key = (w: string) => w.toLowerCase().replace(/[^\w']/g, '')
  const a = parts.filter((_, k) => k % 2 === 0).map(key)
  const b = other.split(/\s+/).map(key)
  // LCS table over words.
  const L = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let x = a.length - 1; x >= 0; x--) for (let y = b.length - 1; y >= 0; y--) L[x][y] = a[x] === b[y] ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1])
  const changed = new Array<boolean>(a.length).fill(true)
  for (let x = 0, y = 0; x < a.length && y < b.length; ) {
    if (a[x] === b[y]) {
      changed[x] = false
      x++
      y++
    } else if (L[x + 1][y] >= L[x][y + 1]) x++
    else y++
  }
  // The whole expression is marked, not just the words that differ ("explain to me", not "to").
  // A pure insertion or deletion leaves one side with nothing changed: then mark the expression wherever it is.
  const none = !changed.some(Boolean)
  for (const w of whole.filter(Boolean)) {
    const ws = w.split(/\s+/).map(key).filter(Boolean)
    for (let x = 0; ws.length && x + ws.length <= a.length; x++)
      if (ws.every((v, k) => a[x + k] === v) && (none || ws.some((_, k) => changed[x + k]))) for (let k = 0; k < ws.length; k++) changed[x + k] = true
  }
  // Bridge short gaps ("takes so long to respond" stays one mark).
  for (let x = 1; x < a.length - 1; x++) {
    if (changed[x]) continue
    const prev = changed.lastIndexOf(true, x - 1)
    const next = changed.indexOf(true, x + 1)
    if (prev >= 0 && next >= 0 && next - prev <= 3) changed[x] = true
  }
  // Group neighbouring changed words (with the spaces between them) into one mark.
  const out: ReactNode[] = []
  let run: string[] = []
  const flush = () => {
    if (!run.length) return
    // Keep trailing punctuation outside the mark: "long." → mark "long", then "."
    const textRun = run.join('')
    const m = textRun.match(/^(.*?)([.,!?;:…"”]*)$/s)!
    out.push(<mark key={out.length} className={tone}>{m[1]}</mark>, m[2])
    run = []
  }
  parts.forEach((part, k) => {
    if (k % 2 === 1) {
      if (run.length && changed[(k + 1) / 2]) run.push(part)
      else {
        flush()
        out.push(part)
      }
      return
    }
    if (changed[k / 2] && key(part)) run.push(part)
    else {
      flush()
      out.push(part)
    }
  })
  flush()
  return out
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
