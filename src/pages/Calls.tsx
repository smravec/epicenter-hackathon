import { useEffect, useState } from 'react'
import { SAMPLE_FILES, useStore } from '../store'
import { callSpeakers, parseTranscript, trackedSpeaker } from '../lib/parse'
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
  // All demo calls, then a simulated practice history for the top phrases so the Study list isn't empty.
  const loadDemo = async () => {
    const texts = await Promise.all(SAMPLES.filter((s) => !loaded.has(s)).map(async (s) => [s, await (await fetch(`samples/${s}`)).text()] as const))
    for (const [name, raw] of texts) add(raw, name)
    dispatch({ type: 'seedPractice' })
  }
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
                <th className="num">Turns analyzed</th>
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
  const speakers = callSpeakers(t)
  const speaker = trackedSpeaker(t, state.learner)
  const mine = speaker ? t.lines.filter((l) => l.speaker === speaker) : []
  const weak = state.phrases.flatMap((p) => (p.status === 'rejected' ? [] : p.occurrences.filter((o) => o.transcriptId === t.id).map((o) => ({ ...o, better: p.text }))))
  const used = state.phrases.flatMap((p) => p.usedIn.filter((u) => u.transcriptId === t.id).map(() => p.text))

  return (
    <>
      <tr className="row" onClick={onToggle}>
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
          <div className="muted small">
            {t.speaker && speakers.includes(t.speaker) && t.speaker !== state.learner ? 'chosen for this call · ' : ''}
            {speakers.length} speaker{speakers.length === 1 ? '' : 's'}
          </div>
        </td>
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
