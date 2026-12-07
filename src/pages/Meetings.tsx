import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SAMPLE_FILES, useStore } from '../store'
import { useAnalysis } from '../analysis'
import { parseTranscript } from '../lib/parse'
import { callDate, callStats } from '../lib/journey'
import { Empty, PageHeader } from '../components'
import { Icon } from '../icons'
import type { Transcript } from '../types'

const SAMPLES = SAMPLE_FILES

export default function Meetings() {
  const { state, dispatch } = useStore()
  const [params, setParams] = useSearchParams()
  const open = params.get('open')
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
  const toggle = (id: string) => setParams(open === id ? {} : { open: id }, { replace: true })

  return (
    <>
      <PageHeader
        mood="listening"
        title="Your meetings"
        sub="Read.ai transcripts of your Google Meet calls. I read your turns for places where a stronger expression would fit, and notice when you use one you’ve practised."
      />

      <section className="card upload">
        <label className="drop">
          <input type="file" accept=".txt,.md,.vtt,text/plain" multiple onChange={(e) => onFiles(e.target.files)} />
          <span className="drop-icon">
            <Icon name="upload" size={26} />
          </span>
          <strong>Upload transcripts</strong>
          <span className="muted small">.txt export from Read.ai, one or more files</span>
        </label>
        <div className="paste">
          <label className="sr-only" htmlFor="paste">
            Paste a transcript
          </label>
          <textarea id="paste" placeholder="…or paste a transcript here" value={paste} onChange={(e) => setPaste(e.target.value)} rows={4} />
          <button
            className="btn primary"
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
            The speakers in these calls agreed to them being analysed. <span className="muted">Calls without consent are never sent to the AI.</span>
          </span>
        </label>
        <div className="samples">
          <span className="muted small">Demo meetings (AI-written):</span>
          {SAMPLES.map((s, i) => (
            <button key={s} className={loaded.has(s) ? 'btn soft sm done' : 'btn soft sm'} disabled={loaded.has(s)} onClick={() => loadSample(s)}>
              <Icon name={loaded.has(s) ? 'check' : 'plus'} size={16} /> Call {i + 1}
            </button>
          ))}
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      {state.transcripts.length > 0 && <AnalysisPanel />}

      {state.transcripts.length === 0 ? (
        <Empty mood="listening">No meetings yet. Upload a transcript or load the demo meetings above.</Empty>
      ) : (
        <ul className="meeting-list">
          {[...state.transcripts].reverse().map((t) => (
            <MeetingItem key={t.id} t={t} open={open === t.id} onToggle={() => toggle(t.id)} />
          ))}
        </ul>
      )}
    </>
  )
}

function MeetingItem({ t, open, onToggle }: { t: Transcript; open: boolean; onToggle: () => void }) {
  const { state, dispatch } = useStore()
  const speakers = [...new Set(t.lines.map((l) => l.speaker))]
  const mine = t.lines.filter((l) => l.speaker === state.learner)
  const { fresh, used } = callStats(t, state.phrases)
  const weak = state.phrases.flatMap((p) => (p.status === 'rejected' ? [] : p.occurrences.filter((o) => o.transcriptId === t.id).map((o) => ({ ...o, better: p.text }))))
  const usedTexts = state.phrases.flatMap((p) => p.usedIn.filter((u) => u.transcriptId === t.id).map(() => p.text))

  return (
    <li className={open ? 'card meeting open' : 'card meeting'}>
      <div className="meeting-head">
        <button className="meeting-toggle" onClick={onToggle} aria-expanded={open}>
          <span className="row-icon" aria-hidden="true">
            <Icon name="video" size={20} />
          </span>
          <span className="grow">
            <strong>{t.title}</strong>
            <span className="muted small">
              {callDate(t)} · {speakers.join(', ')}
            </span>
          </span>
        </button>
        <div className="meeting-stats">
          <span className="stat" title="Your turns in this meeting">
            <strong>{mine.length}</strong> turns
          </span>
          <span className="stat" title="Places where a stronger expression would fit">
            <strong>{weak.length}</strong> weak spots
          </span>
          {used.length > 0 && (
            <span className="chip success pulse-once">
              <Icon name="check" size={14} /> Used {used.length}
            </span>
          )}
          {fresh.length > 0 && <span className="chip lavender">{fresh.length} new</span>}
          <label className="consent-toggle" title="The speakers agreed to this call being analysed">
            <input type="checkbox" checked={!!t.consent} onChange={(e) => dispatch({ type: 'setConsent', id: t.id, consent: e.target.checked })} />
            <span className="small">Consent</span>
          </label>
          <button
            className="icon-btn danger"
            aria-label={`Remove ${t.title}`}
            title="Remove meeting"
            onClick={() => {
              if (confirm(`Remove "${t.title}"?`)) dispatch({ type: 'removeTranscript', id: t.id })
            }}
          >
            <Icon name="trash" size={18} />
          </button>
        </div>
      </div>
      {open && (
        <div className="transcript">
          <p className="legend small">
            <mark className="weak">weak spot</mark> hover for the stronger expression · <mark className="good">used</mark> an expression you practised
          </p>
          {t.lines.map((l, i) => {
            const isMe = l.speaker === state.learner
            return (
              <div key={i} className={isMe ? 'turn me' : 'turn'}>
                <span className="who">
                  {l.speaker} <span className="muted">{l.time}</span>
                </span>
                <span>{isMe ? highlight(l.text, weak, usedTexts) : l.text}</span>
              </div>
            )
          })}
        </div>
      )}
    </li>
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
      <section className="card analysis">
        <Icon name="bulb" size={22} className="analysis-icon" />
        <p>
          <strong>Built-in phrase finder.</strong>{' '}
          <span className="muted">
            AI analysis is off: set <code>ANTHROPIC_API_KEY</code> on the server (for local dev, in <code>.env.local</code>) and restart to find expressions with Claude.
          </span>
        </p>
      </section>
    )
  }
  if (configured === null) return null

  return (
    <section className="card analysis">
      <div className="analysis-row">
        <p>
          {a.status === 'running' ? (
            <>
              <span className="spinner" /> <strong>Reading your meetings with Claude…</strong>
            </>
          ) : a.status === 'error' ? (
            <>
              <strong className="error-text">Analysis didn't finish.</strong> <span className="muted">{a.error}</span>
            </>
          ) : a.status === 'done' ? (
            <>
              <strong>AI analysis</strong>{' '}
              <span className="muted">
                · {found} expression{found === 1 ? '' : 's'} from your meetings{a.runAt && ` · ${new Date(a.runAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
              </span>
            </>
          ) : (
            <span className="muted">Waiting to analyse…</span>
          )}
        </p>
        <button className="btn ghost sm" disabled={a.status === 'running'} onClick={run}>
          <Icon name="refresh" size={16} /> {a.status === 'error' ? 'Retry' : 'Re-analyse'}
        </button>
      </div>
      {a.domains.length > 0 && (
        <p className="small">
          <span className="muted">Your domains:</span>{' '}
          {a.domains.map((d) => (
            <span key={d} className="chip">
              {d}
            </span>
          ))}
        </p>
      )}
      {a.skipped.length > 0 && <p className="small muted">Not analysed: {a.skipped.map((s) => `${s.title} (${s.reason})`).join('; ')}</p>}
      {a.rejected.length > 0 && (
        <p className="small muted">
          {a.rejected.length} suggestion{a.rejected.length === 1 ? '' : 's'} failed the evidence check and {a.rejected.length === 1 ? 'is' : 'are'} hidden.{' '}
          <button className="btn link inline" onClick={() => setShowRejected(!showRejected)}>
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
