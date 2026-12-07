import { useEffect, useState } from 'react'
import { SAMPLE_FILES, useStore } from '../store'
import { useAnalysis } from '../analysis'
import { parseTranscript } from '../lib/parse'
import { Empty, PageHeader } from '../components'
import type { Transcript } from '../types'
import { FINAL, dismissBot, leaveBot, sendBot, startPolling, useMeetBots, type MeetBot } from '../meetbot'

const SAMPLES = SAMPLE_FILES

export default function Calls() {
  const { state, dispatch } = useStore()
  const [open, setOpen] = useState<string | null>(null)
  const [paste, setPaste] = useState('')
  const [error, setError] = useState('')
  const [consent, setConsent] = useState(false)

  const add = (raw: string, fileName: string) => {
    const parsed = parseTranscript(raw, fileName)
    if (parsed.lines.length === 0) {
      setError(`No speaker lines found in ${fileName}. Expected lines like "Name  00:01:02" followed by text.`)
      return
    }
    setError('')
    const isSample = SAMPLES.includes(fileName)
    dispatch({ type: 'addTranscript', transcript: { ...parsed, id: crypto.randomUUID(), uploadedAt: Date.now(), consent: isSample || consent } })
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
        <label className="consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            The speakers in these calls agreed to them being analyzed. <span className="muted">Calls without consent are never sent to the AI.</span>
          </span>
        </label>
        <div className="samples">
          <span className="muted">Demo calls (AI-written):</span>
          {SAMPLES.map((s, i) => (
            <button key={s} className="ghost" disabled={loaded.has(s)} onClick={() => loadSample(s)}>
              {loaded.has(s) ? '✓ ' : '+ '}Call {i + 1}
            </button>
          ))}
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      {state.transcripts.length > 0 && <AnalysisPanel />}

      {state.transcripts.length === 0 ? (
        <Empty>No calls yet. Upload a transcript or load the demo calls.</Empty>
      ) : (
        <section className="panel">
          <table className="calls">
            <thead>
              <tr>
                <th>Call</th>
                <th>Speakers</th>
                <th>Consent</th>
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
  const weak = state.phrases.flatMap((p) => (p.status === 'rejected' ? [] : p.occurrences.filter((o) => o.transcriptId === t.id).map((o) => ({ ...o, better: p.text }))))
  const used = state.phrases.flatMap((p) => p.usedIn.filter((u) => u.transcriptId === t.id).map(() => p.text))

  return (
    <>
      <tr className="row" onClick={onToggle}>
        <td>
          <strong>{t.title}</strong>
          <div className="muted small">{t.date || t.fileName}</div>
        </td>
        <td className="small">{speakers.join(', ')}</td>
        <td onClick={(e) => e.stopPropagation()}>
          <label className="consent-toggle" title="The speakers agreed to this call being analyzed">
            <input type="checkbox" checked={!!t.consent} onChange={(e) => dispatch({ type: 'setConsent', id: t.id, consent: e.target.checked })} />
            <span className="small">{t.consent ? 'yes' : 'no'}</span>
          </label>
        </td>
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
          <td colSpan={7}>
            <div className="transcript">
              {t.lines.map((l, i) => {
                const isMe = l.speaker === state.learner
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
          </td>
        </tr>
      )}
    </>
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

function AnalysisPanel() {
  const { state } = useStore()
  const { configured, run } = useAnalysis()
  const [showRejected, setShowRejected] = useState(false)
  const a = state.analysis
  const found = state.phrases.filter((p) => p.source === 'ai').length

  if (configured === false || a.status === 'unavailable') {
    return (
      <section className="panel analysis">
        <p>
          <strong>Built-in phrase finder.</strong>{' '}
          <span className="muted">
            AI analysis is off: set <code>ANTHROPIC_API_KEY</code> on the server (for local dev, in <code>.env.local</code>) and restart to find phrases with Claude.
          </span>
        </p>
      </section>
    )
  }
  if (configured === null) return null

  return (
    <section className="panel analysis">
      <div className="analysis-row">
        <p>
          {a.status === 'running' ? (
            <>
              <span className="spinner" /> <strong>Analyzing your calls with Claude…</strong>
            </>
          ) : a.status === 'error' ? (
            <>
              <strong className="error-text">Analysis didn't finish.</strong> <span className="muted">{a.error}</span>
            </>
          ) : a.status === 'done' ? (
            <>
              <strong>AI analysis</strong>{' '}
              <span className="muted">
                · {found} phrase{found === 1 ? '' : 's'} from your calls{a.runAt && ` · ${new Date(a.runAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
              </span>
            </>
          ) : (
            <span className="muted">Waiting to analyze…</span>
          )}
        </p>
        <button className="ghost" disabled={a.status === 'running'} onClick={run}>
          {a.status === 'error' ? 'Retry' : 'Re-analyze'}
        </button>
      </div>
      {a.domains.length > 0 && (
        <p className="small">
          <span className="muted">Your domains:</span> {a.domains.map((d) => <span key={d} className="pill">{d}</span>)}
        </p>
      )}
      {a.skipped.length > 0 && (
        <p className="small muted">
          Not analyzed: {a.skipped.map((s) => `${s.title} (${s.reason})`).join('; ')}
        </p>
      )}
      {a.rejected.length > 0 && (
        <p className="small muted">
          {a.rejected.length} suggestion{a.rejected.length === 1 ? '' : 's'} failed the evidence check and {a.rejected.length === 1 ? 'is' : 'are'} hidden.{' '}
          <button className="link inline-link" onClick={() => setShowRejected(!showRejected)}>
            {showRejected ? 'hide' : 'why?'}
          </button>
        </p>
      )}
      {showRejected && (
        <ul className="small muted rejected-list">
          {a.rejected.map((r, i) => (
            <li key={i}>
              “{r.phrase}”: {r.reason}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const BOT_STATUS: Record<string, string> = {
  queued: 'Starting the bot…',
  pickup_delayed: 'Starting the bot (delayed)…',
  joining_call: 'Joining the call…',
  in_waiting_room: 'Waiting to be let in: click Admit for "Epicenter Notetaker" in Meet',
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
      <p className="muted small">A bot called “Epicenter Notetaker” asks to join the call. Admit it in Meet.</p>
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
