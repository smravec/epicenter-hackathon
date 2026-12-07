import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SAMPLE_FILES, useStore } from '../store'
import { callSpeakers, parseTranscript, trackedSpeaker } from '../lib/parse'
import { callDate, callStats } from '../lib/journey'
import { Empty, PageHeader } from '../components'
import { Icon } from '../icons'
import type { Phrase, Transcript } from '../types'
import { isAnalysisConfigured } from '../lib/ai'
import { improvementsFor, translateImprovements, translationKey, type Improvement } from '../lib/improvements'
import { NATIVE_LANGUAGES, phraseInNative } from '../lib/sentences'
import { FINAL, dismissBot, leaveBot, sendBot, startPolling, useMeetBots, type MeetBot } from '../meetbot'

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
  // All demo calls, then a simulated practice history for the top phrases so the study list isn't empty.
  const loadDemo = async () => {
    const texts = await Promise.all(SAMPLES.filter((s) => !loaded.has(s)).map(async (s) => [s, await (await fetch(`samples/${s}`)).text()] as const))
    for (const [name, raw] of texts) add(raw, name)
    dispatch({ type: 'seedPractice' })
  }
  const loaded = new Set(state.transcripts.map((t) => t.fileName))
  const toggle = (id: string) => setParams(open === id ? {} : { open: id }, { replace: true })

  return (
    <>
      <PageHeader
        mood="listening"
        title="Your meetings"
        sub="Read.ai transcripts of your Google Meet calls. I read your turns for places where a stronger expression would fit, and notice when you use one you’ve practised."
      />

      <MeetBotPanel />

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
          <button className="btn primary sm" onClick={loadDemo} title="Loads all demo meetings and gives the top expressions a simulated practice history">
            <Icon name="sparkle" size={16} /> Load demo data
          </button>
          {SAMPLES.map((s, i) => (
            <button key={s} className={loaded.has(s) ? 'btn soft sm done' : 'btn soft sm'} disabled={loaded.has(s)} onClick={() => loadSample(s)}>
              <Icon name={loaded.has(s) ? 'check' : 'plus'} size={16} /> Call {i + 1}
            </button>
          ))}
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      {state.transcripts.length === 0 ? (
        <Empty mood="listening">No meetings yet. Upload a transcript or load the demo data above.</Empty>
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
  const speakers = callSpeakers(t)
  const speaker = trackedSpeaker(t, state.learner)
  const mine = speaker ? t.lines.filter((l) => l.speaker === speaker) : []
  const [tab, setTab] = useState<'improve' | 'transcript'>('improve')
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
              {callDate(t)} · {speakers.length} speaker{speakers.length === 1 ? '' : 's'}
            </span>
          </span>
        </button>
        <div className="meeting-stats">
          <label className="speaker-pick" title="Whose speech to analyse in this call. Only this person's turns feed the study list.">
            <span className="muted small">Speaker</span>
            <select
              className={speaker ? 'call-speaker' : 'call-speaker missing'}
              aria-label={`Speaker to analyse in ${t.title}`}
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
          </label>
          <span className="stat" title="Turns analysed in this meeting">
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
        <div className="meeting-body">
          <div className="segmented call-tabs" role="tablist">
            {(['improve', 'transcript'] as const).map((k) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                {k === 'improve' ? 'Improvements' : 'Transcript'}
              </button>
            ))}
          </div>
          {tab === 'improve' ? (
            <CallImprovements t={t} speaker={speaker} />
          ) : (
            <div className="transcript">
              <p className="legend small">
                <mark className="weak">weak spot</mark> hover for the stronger expression · <mark className="good">used</mark> an expression you practised
              </p>
              {t.lines.map((l, i) => {
                const isMe = !!speaker && l.speaker === speaker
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
        </div>
      )}
    </li>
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

const STATUS_LABEL = { new: 'new', active: 'in practice', learnt: 'made yours', rejected: 'not for me' } as const

/** The tracked speaker's sentences worth improving in this call, and the phrases to learn from them, in English and the mother tongue. */
function CallImprovements({ t, speaker }: { t: Transcript; speaker: string }) {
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

  if (!speaker) return <p className="muted small">Choose a speaker for this meeting to see what to improve.</p>
  if (!items.length) return <p className="muted small">Nothing to improve in {speaker}'s turns in this meeting.</p>

  const phrases = [...new Map(items.flatMap((i) => i.fixes.map((f) => [f.phrase.id, f.phrase] as const))).values()]
  const nativeOf = (p: (typeof phrases)[number]) => phraseInNative(p, native) ?? items.map((i) => tr(i)?.phrases?.[p.text]).find(Boolean) ?? null
  const pending = (
    <span className="muted small">
      {busy ? (
        'Translating…'
      ) : error ? (
        <>
          {error}{' '}
          <button className="btn link inline" onClick={request}>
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
      <section>
        <h3>
          Sentences worth improving <span className="muted small">{items.length} · {speaker}</span>
        </h3>
        <ol className="improve-list">
          {items.map((i) => {
            const x = tr(i)
            return (
              <li key={i.id} className="compare">
                {i.time && <span className="src">{i.time}</span>}
                <p>
                  <span className="tag">You said</span>
                  <q>{highlight(i.original, i.fixes.map((f) => ({ weak: f.weak, better: f.phrase.text })), [])}</q>
                </p>
                <p>
                  <span className="tag good">Stronger</span>
                  {i.improved ? (
                    <q>{highlight(i.improved, [], i.fixes.map((f) => f.phrase.text))}</q>
                  ) : (
                    <span className="muted">Use {i.fixes.map((f) => `“${f.phrase.text}”`).join(', ')} here.</span>
                  )}
                </p>
                {i.improved && (
                  <p lang={native}>
                    <span className="tag">{nativeName}</span>
                    {x ? <Braced text={x.text} /> : pending}
                  </p>
                )}
              </li>
            )
          })}
        </ol>
      </section>
      <section>
        <h3>
          Expressions to learn from this meeting <span className="muted small">{phrases.length}</span>
        </h3>
        <div className="table-wrap">
          <table className="phrase-table">
            <thead>
              <tr>
                <th>English</th>
                <th>{nativeName}</th>
                <th className="num">In this meeting</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {phrases.map((p) => (
                <CallPhraseRow key={p.id} p={p} nativeText={nativeOf(p)} pending={pending} count={items.filter((i) => i.fixes.some((f) => f.phrase.id === p.id)).length} />
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

/** One phrase in a meeting's table; Edit changes the English phrase and its mother-tongue form in place. */
function CallPhraseRow({ p, nativeText, pending, count }: { p: Phrase; nativeText: string | null; pending: ReactNode; count: number }) {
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
  const status = <span className={p.status === 'learnt' ? 'chip success' : p.status === 'active' ? 'chip lavender' : 'chip'}>{STATUS_LABEL[p.status]}</span>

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
            <button className="btn primary sm" disabled={!text.trim()}>
              Save
            </button>
            <button type="button" className="btn ghost sm" onClick={() => setEditing(false)}>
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
        <button className="btn link sm" onClick={start}>
          Edit
        </button>
        <button className="btn link muted sm" onClick={() => dispatch({ type: 'setStatus', id: p.id, status: 'rejected' })} title="Take this phrase out of your study list">
          Remove
        </button>
      </td>
    </tr>
  )
}

/** A translated sentence with each phrase's rendering, marked by {braces}, underlined. */
function Braced({ text }: { text: string }) {
  return <q>{text.split(/(\{[^}]+\})/).map((part, i) => (part.startsWith('{') && part.endsWith('}') ? <u key={i}>{part.slice(1, -1)}</u> : part))}</q>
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
    <section className="card meetbot">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <span className="row-icon" aria-hidden="true">
          <Icon name="video" size={20} />
        </span>
        <label className="sr-only" htmlFor="meet-url">
          Google Meet link
        </label>
        <input id="meet-url" type="url" placeholder="Paste a Google Meet link, e.g. https://meet.google.com/abc-defg-hij" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className="btn primary" disabled={busy || !url.trim()}>
          {busy ? 'Sending…' : 'Send bot to call'}
        </button>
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
      <span className={done ? 'chip' : 'chip lavender'}>{b.code}</span>
      <span>
        {BOT_STATUS[b.status] ?? b.status}
        {b.error && <span className="error"> {b.error}</span>}
      </span>
      {done ? (
        <button className="btn link muted sm" onClick={() => dismissBot(b.id)}>
          Dismiss
        </button>
      ) : (
        <button className="btn link sm" onClick={() => void leaveBot(b.id).catch(() => {})}>
          Make it leave
        </button>
      )}
    </li>
  )
}
