import { useState } from 'react'
import { useStore } from '../store'
import { parseTranscript } from '../lib/parse'
import { Empty, PageHeader } from '../components'
import type { Transcript } from '../types'
import { dismissBot, leaveBot, sendBot, useMeetBots, type MeetBot } from '../meetbot'

const SAMPLES = ['call-1-weekly-sync.txt', 'call-2-risk-review.txt', 'call-3-go-no-go.txt']

export default function Calls() {
  const { state, dispatch } = useStore()
  const [open, setOpen] = useState<string | null>(null)
  const [paste, setPaste] = useState('')
  const [error, setError] = useState('')

  const add = (raw: string, fileName: string) => {
    const parsed = parseTranscript(raw, fileName)
    if (parsed.lines.length === 0) {
      setError(`No speaker lines found in ${fileName}. Expected lines like "Name  00:01:02" followed by text.`)
      return
    }
    setError('')
    dispatch({ type: 'addTranscript', transcript: { ...parsed, id: crypto.randomUUID(), uploadedAt: Date.now() } })
  }

  const onFiles = async (files: FileList | null) => {
    for (const f of Array.from(files ?? [])) add(await f.text(), f.name)
  }

  const loadSample = async (name: string) => add(await (await fetch(`samples/${name}`)).text(), name)
  const loaded = new Set(state.transcripts.map((t) => t.fileName))

  return (
    <>
      <PageHeader title="Calls" sub="Read.ai transcripts of your Google Meet calls. Each upload is scanned for places where you could have used a stronger phrase." />

      <MeetBotPanel />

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
        <div className="samples">
          <span className="muted">Demo calls:</span>
          {SAMPLES.map((s, i) => (
            <button key={s} className="ghost" disabled={loaded.has(s)} onClick={() => loadSample(s)}>
              {loaded.has(s) ? '✓ ' : '+ '}Call {i + 1}
            </button>
          ))}
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      {state.transcripts.length === 0 ? (
        <Empty>No calls yet. Upload a transcript or load the demo calls.</Empty>
      ) : (
        <section className="panel">
          <table className="calls">
            <thead>
              <tr>
                <th>Call</th>
                <th>Speakers</th>
                <th className="num">Your turns</th>
                <th className="num">Weak spots</th>
                <th className="num">Phrases used</th>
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
    </>
  )
}

function CallRow({ t, open, onToggle }: { t: Transcript; open: boolean; onToggle: () => void }) {
  const { state, dispatch } = useStore()
  const speakers = [...new Set(t.lines.map((l) => l.speaker))]
  const mine = t.lines.filter((l) => l.speaker === state.learner)
  const weak = state.phrases.flatMap((p) => (p.status === 'rejected' ? [] : p.occurrences)).filter((o) => o.transcriptId === t.id)
  const used = state.phrases.flatMap((p) => p.usedIn.filter((u) => u.transcriptId === t.id).map(() => p.text))

  return (
    <>
      <tr className="row" onClick={onToggle}>
        <td>
          <strong>{t.title}</strong>
          <div className="muted small">{t.date || t.fileName}</div>
        </td>
        <td className="small">{speakers.join(', ')}</td>
        <td className="num">{mine.length}</td>
        <td className="num">{weak.length || '—'}</td>
        <td className="num">{used.length ? <span className="pill good">{used.length}</span> : '—'}</td>
        <td className="num">
          <button
            className="link danger"
            onClick={(e) => {
              e.stopPropagation()
              if (confirm(`Remove "${t.title}"?`)) dispatch({ type: 'removeTranscript', id: t.id })
            }}
          >
            Remove
          </button>
        </td>
      </tr>
      {open && (
        <tr className="detail">
          <td colSpan={6}>
            <div className="transcript">
              {t.lines.map((l, i) => {
                const isMe = l.speaker === state.learner
                return (
                  <div key={i} className={isMe ? 'turn me' : 'turn'}>
                    <span className="who">
                      {l.speaker} <span className="muted">{l.time}</span>
                    </span>
                    <span>{isMe ? highlight(l.text, weak.map((w) => w.weak), used) : l.text}</span>
                  </div>
                )
              })}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

function highlight(text: string, weak: string[], good: string[]) {
  const marks = [...weak.map((w) => ({ w, tone: 'weak' })), ...good.map((w) => ({ w, tone: 'good' }))].filter((m) => m.w)
  if (!marks.length) return text
  const re = new RegExp(`(${marks.map((m) => m.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  return text.split(re).map((part, i) => {
    const m = marks.find((x) => x.w.toLowerCase() === part.toLowerCase())
    return m ? (
      <mark key={i} className={m.tone}>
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
  in_waiting_room: 'Waiting to be let in: click Admit for "Epicenter Notetaker" in Meet',
  in_call_not_recording: 'In the call',
  in_call_recording: 'In the call, recording',
  recording_paused: 'Recording paused',
  recording_resumed: 'In the call, recording',
  transcribing: 'Call ended, transcribing…',
  completed: 'Call ended, fetching the transcript…',
  done: 'Transcript added to Calls',
  failed: 'Failed',
}

function MeetBotPanel() {
  const bots = useMeetBots()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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
      <p className="muted small">A bot called “Epicenter Notetaker” asks to join. Admit it in Meet. When the call ends, its transcript shows up here as a new call.</p>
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
  const live = !['done', 'failed', 'transcribing', 'completed'].includes(b.status)
  return (
    <li>
      <span className={b.status === 'done' ? 'pill good' : b.status === 'failed' ? 'pill' : 'pill accent'}>{b.code}</span>
      <span>
        {BOT_STATUS[b.status] ?? b.status}
        {b.error && <span className="error"> {b.error}</span>}
      </span>
      {live ? (
        <button className="link danger" onClick={() => void leaveBot(b.id).catch(() => {})}>
          Make it leave
        </button>
      ) : (
        ['done', 'failed'].includes(b.status) && (
          <button className="link muted" onClick={() => dismissBot(b.id)}>
            Dismiss
          </button>
        )
      )}
    </li>
  )
}
