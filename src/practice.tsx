import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useNow, useStore } from './store'
import { NATIVE_LANGUAGES, TARGET_LANGUAGES, promptFor, type Prompt } from './lib/sentences'
import { exerciseFor, gradeAnswer, type ExerciseType, type Graded } from './lib/model'
import { planSession, sessionQueue } from './lib/session'
import { Memo, type MemoMood } from './memo'
import { Icon } from './icons'
import { relTime } from './components'
import type { Phrase, Settings } from './types'

// ---------- opening the pop-up: by button or by schedule ----------

const Ctx = createContext<{ open: (ids?: string[]) => void } | null>(null)
export const usePractice = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('usePractice outside PracticeProvider')
  return c
}

function sessionStartToday(now: number, s: Settings) {
  const [h, m] = s.time.split(':').map(Number)
  const d = new Date(now)
  d.setHours(h || 0, m || 0, 0, 0)
  return d.getTime()
}

/** Inside today's study window: a study day (or no days set) and past session time. */
function inStudyWindow(now: number, s: Settings) {
  if (s.days.length === 0) return true
  return s.days.includes(new Date(now).getDay()) && now >= sessionStartToday(now, s)
}

export function PracticeProvider({ children }: { children: ReactNode }) {
  const { state, dispatch } = useStore()
  const now = useNow(10_000)
  const [queue, setQueue] = useState<string[] | null>(null)

  // No ids: the planned session. With ids: practise exactly those phrases (e.g. "Practise" on one card).
  const open = useCallback(
    (ids?: string[]) => setQueue(ids?.length ? ids : sessionQueue(state.phrases, Date.now(), state.settings)),
    [state.phrases, state.settings],
  )
  const close = () => {
    setQueue(null)
    dispatch({ type: 'practiceClosed' })
  }

  // Schedule: during the study window, open when there is something to practise
  // (phrases due, or new ones waiting) and either the session hasn't been opened
  // today or a phrase came due since the last close.
  useEffect(() => {
    if (queue) return
    const s = state.settings
    if (s.paused) return
    if (!inStudyWindow(now, s)) return
    const { due, session } = planSession(state.phrases, now, s)
    if (!session.length) return
    const closed = state.practiceClosedAt ?? 0
    if (closed < sessionStartToday(now, s) || due.some((p) => (p.nextDue ?? 0) > closed)) open()
  }, [now, queue, state.phrases, state.settings, state.practiceClosedAt, open])

  return (
    <Ctx.Provider value={{ open }}>
      {children}
      {queue && <PracticeModal queue={queue} onClose={close} />}
    </Ctx.Provider>
  )
}

// ---------- speech to text ----------

interface Recognition {
  lang: string
  interimResults: boolean
  continuous: boolean
  start(): void
  stop(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type RecognitionCtor = new () => Recognition
const SR: RecognitionCtor | undefined =
  (window as unknown as { SpeechRecognition?: RecognitionCtor }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: RecognitionCtor }).webkitSpeechRecognition

const SPEECH_LANG = { en: 'en-US' } as const

function useSpeech(lang: string, onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState('')
  const rec = useRef<Recognition | null>(null)

  const start = () => {
    if (!SR) return
    setError('')
    setInterim('')
    const r = new SR()
    r.lang = lang
    r.interimResults = true
    r.continuous = false
    let finalText = ''
    r.onresult = (e) => {
      let text = ''
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript
      setInterim(text)
      if (e.results[e.results.length - 1].isFinal) finalText = text
    }
    r.onerror = (e) =>
      setError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone access is blocked. Allow it in the browser, or type your answer.' : e.error === 'no-speech' ? "I didn't catch anything. Try again when you're ready." : `Speech recognition error: ${e.error}`)
    r.onend = () => {
      setListening(false)
      if (finalText.trim()) onFinal(finalText.trim())
    }
    rec.current = r
    r.start()
    setListening(true)
  }
  const stop = () => rec.current?.stop()
  useEffect(() => () => rec.current?.stop(), [])
  return { supported: !!SR, listening, interim, error, start, stop }
}

// ---------- the focused practice screen ----------

type Outcome = 'correct' | 'missed' | 'removed' | 'learnt'

function PracticeModal({ queue: initial, onClose }: { queue: string[]; onClose: () => void }) {
  const { state, dispatch } = useStore()
  // Duolingo-style: a missed phrase goes back to the end of the session until it is answered right.
  const [queue, setQueue] = useState(initial)
  const [answered, setAnswered] = useState<Set<string>>(() => new Set())
  const [i, setI] = useState(0)
  const [outcomes, setOutcomes] = useState<Outcome[]>([])
  const phrase = state.phrases.find((p) => p.id === queue[i])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const advance = (o: Outcome) => {
    setOutcomes((x) => [...x, o])
    setI((x) => x + 1)
  }

  const done = i >= queue.length
  const pct = queue.length ? (Math.min(i, queue.length) / queue.length) * 100 : 0

  return (
    <div className="focus" role="dialog" aria-modal="true" aria-label="Practice">
      <header className="focus-head">
        <button className="icon-btn" onClick={onClose} aria-label="Close practice">
          <Icon name="close" />
        </button>
        <div className="session-bar" role="progressbar" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={Math.min(i, queue.length)} aria-label="Session progress">
          <span style={{ width: `${pct}%` }} />
        </div>
        <span className="session-count">{!done && queue.length > 0 ? `${i + 1} / ${queue.length}` : queue.length ? 'Done' : ''}</span>
      </header>

      <div className="focus-body">
        {queue.length === 0 ? (
          <div className="focus-card center">
            <Memo mood="thinking" size={140} />
            <h2>Nothing to practise yet</h2>
            <p className="muted">
              <Link to="/meetings" onClick={onClose}>
                Upload a meeting or load the demo data
              </Link>
              , or add an expression of your own in{' '}
              <Link to="/vocabulary" onClick={onClose}>
                Vocabulary
              </Link>
              , and I'll line up your first session.
            </p>
          </div>
        ) : done ? (
          <Summary outcomes={outcomes} ids={[...new Set(queue)]} onClose={onClose} />
        ) : phrase ? (
          <Card
            key={`${phrase.id}-${i}`}
            phrase={phrase}
            onAnswer={(graded, exercise, said, sentence) => {
              dispatch({ type: 'review', id: phrase.id, graded, exercise, firstTry: !answered.has(phrase.id), said, sentence })
              setAnswered((x) => new Set(x).add(phrase.id))
              if (!graded.correct) setQueue((q) => [...q, phrase.id])
              advance(graded.correct ? 'correct' : 'missed')
            }}
            onRemove={() => {
              dispatch({ type: 'setStatus', id: phrase.id, status: 'rejected' })
              advance('removed')
            }}
            onLearnt={() => {
              dispatch({ type: 'setStatus', id: phrase.id, status: 'learnt' })
              advance('learnt')
            }}
          />
        ) : (
          // Phrase disappeared mid-session (e.g. removed elsewhere): skip it.
          <SkipMissing onSkip={() => setI((x) => x + 1)} />
        )}
      </div>
    </div>
  )
}

function SkipMissing({ onSkip }: { onSkip: () => void }) {
  useEffect(onSkip, [onSkip])
  return null
}

function Card({
  phrase,
  onAnswer,
  onRemove,
  onLearnt,
}: {
  phrase: Phrase
  onAnswer: (graded: Graded, exercise: ExerciseType, said: string, sentence?: number) => void
  onRemove: () => void
  onLearnt: () => void
}) {
  const { settings, model } = useStore().state
  const [prompt] = useState<Prompt>(() => promptFor(phrase, settings.native))
  // Birdbrain picks how much help to give: the phrase shown, shown with a gap, or hidden.
  const [exercise] = useState(() => exerciseFor(model, phrase.text, Date.now()))
  const targetName = TARGET_LANGUAGES[settings.target]
  const [said, setSaid] = useState<string | null>(null)
  const [typing, setTyping] = useState(false)
  const [typed, setTyped] = useState('')
  const [hint, setHint] = useState(false) // asked for the phrase: counts as the easiest exercise
  const [revealed, setRevealed] = useState(false) // couldn't recall it: the answer is shown and the card counts as missed
  const speech = useSpeech(SPEECH_LANG[settings.target], (t) => setSaid(t))

  const graded = said === null ? null : gradeAnswer(phrase.text, said)
  const correct = !!graded?.correct
  const type: ExerciseType = hint ? 'repeat' : exercise.type
  const sentence = prompt.index >= 0 ? prompt.index : undefined
  const [nb, np, na] = prompt.native
  const mood: MemoMood = revealed ? 'encouraging' : said !== null ? (correct ? 'celebrating' : 'encouraging') : speech.listening ? 'listening' : 'practising'
  const shownHint = hint ? phrase.text : exercise.shown

  return (
    <div className="focus-card">
      <div className="coach">
        <Memo mood={mood} size={92} key={mood} className="pop-in" />
        <p className="coach-line">
          {revealed
            ? 'Here it is. Say it aloud once, and it’ll come back later in this session.'
            : said !== null
            ? correct
              ? 'That’s it. Words worth keeping.'
              : 'Almost! Try it in a different sentence.'
            : speech.listening
              ? 'I’m listening…'
              : `Say it in ${targetName}, in your own words.`}
        </p>
      </div>

      <p className="eyebrow">
        {NATIVE_LANGUAGES[settings.native]} → {targetName}
      </p>
      <p className="native" lang={settings.native}>
        {nb}
        <u>{np}</u>
        {na}
      </p>
      <p className="muted small">The underlined part is the expression you’re practising.</p>

      <div className="hint-row">
        {shownHint ? (
          <span className="hint-chip">
            <Icon name="bulb" size={16} /> {shownHint}
          </span>
        ) : null}
        {!hint && exercise.type !== 'repeat' && said === null && !revealed && (
          <button className="btn ghost sm" onClick={() => setHint(true)}>
            <Icon name="bulb" size={16} /> {exercise.shown ? 'Show the full phrase' : 'Hint'}
          </button>
        )}
      </div>

      {revealed ? (
        <div className="result bad" role="status">
          <p className="verdict">
            <Icon name="bulb" size={22} /> The correct answer
          </p>
          <dl>
            <dt>{targetName}</dt>
            <dd>
              {prompt.english ? (
                <>
                  {prompt.english[0]}
                  <strong className="target">{prompt.english[1]}</strong>
                  {prompt.english[2]}
                </>
              ) : (
                <strong className="target">{phrase.text}</strong>
              )}
            </dd>
          </dl>
          <p className="muted small">This card counts as missed, so it comes back at the end of the session.</p>
        </div>
      ) : said === null ? (
        <div className="answer">
          {speech.supported && !typing && (
            <>
              <button
                className={speech.listening ? 'mic-btn on' : 'mic-btn'}
                onClick={speech.listening ? speech.stop : speech.start}
                aria-label={speech.listening ? 'Stop listening' : 'Start speaking'}
                aria-pressed={speech.listening}
              >
                <span className="ring" />
                <span className="ring r2" />
                <Icon name="mic" size={34} />
              </button>
              <div className={speech.listening ? 'waves on' : 'waves'} aria-hidden="true">
                {Array.from({ length: 9 }, (_, k) => (
                  <span key={k} style={{ animationDelay: `${(k % 5) * 0.11}s` }} />
                ))}
              </div>
              <p className="mic-label">{speech.listening ? 'Listening… tap to finish' : 'Tap and speak'}</p>
              {speech.interim && <p className="interim">“{speech.interim}”</p>}
              {speech.error && <p className="error">{speech.error}</p>}
            </>
          )}
          {typing || !speech.supported ? (
            <form
              className="typed"
              onSubmit={(e) => {
                e.preventDefault()
                if (typed.trim()) setSaid(typed.trim())
              }}
            >
              {!speech.supported && <p className="muted small">Speech recognition isn't available in this browser (try Chrome or Safari). Type your answer instead.</p>}
              <input autoFocus placeholder={`Type the ${targetName} sentence`} value={typed} onChange={(e) => setTyped(e.target.value)} />
              <button className="btn primary" disabled={!typed.trim()}>
                Check
              </button>
            </form>
          ) : (
            <button className="btn link" onClick={() => setTyping(true)}>
              <Icon name="keyboard" size={18} /> Type instead
            </button>
          )}
          <button
            className="btn link muted reveal"
            onClick={() => {
              speech.stop()
              setRevealed(true)
            }}
          >
            Show the correct answer
          </button>
        </div>
      ) : (
        <Result said={said} graded={graded!} phrase={phrase.text} english={prompt.english} />
      )}

      <footer className="focus-foot">
        <div className="quiet-actions">
          <button className="btn link muted" onClick={onRemove} title="Take this phrase out of your study list">
            Not for me
          </button>
          <button className="btn link muted" onClick={onLearnt} title="You already know it: move it to Made yours">
            I already know it
          </button>
        </div>
        {revealed && (
          <div className="main-actions">
            <button className="btn primary" autoFocus onClick={() => onAnswer(gradeAnswer(phrase.text, ''), type, '', sentence)}>
              Next exercise <Icon name="arrow" size={18} />
            </button>
          </div>
        )}
        {said !== null && !revealed && (
          <div className="main-actions">
            {!correct && (
              <>
                <button className="btn ghost" onClick={() => setSaid(null)}>
                  Try again
                </button>
                <button
                  className="btn ghost"
                  onClick={() => onAnswer({ correct: true, marks: graded!.marks.map((m) => ({ ...m, mark: m.mark === 'missed' ? 'right' : m.mark })) }, type, said, sentence)}
                  title="Speech recognition misheard you"
                >
                  I said it right
                </button>
              </>
            )}
            <button className="btn primary" autoFocus onClick={() => onAnswer(graded!, type, said, sentence)}>
              Next exercise <Icon name="arrow" size={18} />
            </button>
          </div>
        )}
      </footer>
    </div>
  )
}

function Mark({ text, phrase, tone }: { text: string; phrase: string; tone: 'good' | 'weak' }) {
  const i = text.toLowerCase().indexOf(phrase.toLowerCase())
  if (i < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, i)}
      <mark className={tone}>{text.slice(i, i + phrase.length)}</mark>
      {text.slice(i + phrase.length)}
    </>
  )
}

function Result({ said, graded, phrase, english }: { said: string; graded: Graded; phrase: string; english: Prompt['english'] }) {
  const correct = graded.correct
  const missed = graded.marks.filter((m) => m.mark === 'missed').map((m) => m.word)
  const typos = graded.marks.filter((m) => m.mark === 'typo')
  return (
    <div className={correct ? 'result good' : 'result bad'} role="status">
      <p className="verdict">
        <Icon name={correct ? 'checkCircle' : 'refresh'} size={22} />
        {correct ? 'You used the expression.' : <>Not quite yet. The expression is “{phrase}”{missed.length > 0 && <>; missing {missed.map((w) => `“${w}”`).join(', ')}</>}.</>}
      </p>
      {typos.length > 0 && <p className="muted small">Close: {typos.map((t) => `“${t.said}” → “${t.word}”`).join(', ')}</p>}
      <dl>
        <dt>You said</dt>
        <dd>
          “<Mark text={said} phrase={phrase} tone="good" />”
        </dd>
        {english && (
          <>
            <dt>{correct ? 'Model answer' : 'Try it like this'}</dt>
            <dd>
              {english[0]}
              <strong className="target">{english[1]}</strong>
              {english[2]}
            </dd>
          </>
        )}
      </dl>
    </div>
  )
}

function Summary({ outcomes, ids, onClose }: { outcomes: Outcome[]; ids: string[]; onClose: () => void }) {
  const { state } = useStore()
  const now = useNow()
  const n = (o: Outcome) => outcomes.filter((x) => x === o).length
  const parts = [
    [n('correct'), 'right'],
    [n('missed'), 'to revisit'],
    [n('learnt'), 'marked as known'],
    [n('removed'), 'set aside'],
  ].filter(([c]) => c) as [number, string][]
  const practised = ids.map((id) => state.phrases.find((p) => p.id === id)).filter((p): p is Phrase => !!p)
  const madeYours = practised.filter((p) => p.status === 'learnt').length

  return (
    <div className="focus-card center">
      <Memo mood="celebrating" size={150} className="pop-in" />
      <h2>{madeYours ? 'You made it yours!' : 'Session complete'}</h2>
      <p className="muted">{parts.map(([c, l]) => `${c} ${l}`).join(' · ')}</p>

      {practised.length > 0 && (
        <ul className="upcoming">
          {practised.map((p) => (
            <li key={p.id}>
              <span className="phrase">{p.text}</span>
              {p.status === 'learnt' ? (
                <span className="chip success">
                  <Icon name="check" size={14} /> Made yours
                </span>
              ) : p.status === 'rejected' ? (
                <span className="chip">Set aside</span>
              ) : p.nextDue ? (
                <span className="chip lavender">
                  <Icon name="clock" size={14} /> Next repetition {relTime(p.nextDue, now)}
                </span>
              ) : (
                <span className="chip">Waiting</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="muted small">I bring each expression back just before you’d forget it. Missed ones return sooner, and known ones wait longer.</p>
      <button className="btn primary lg" autoFocus onClick={onClose}>
        Keep it
      </button>
    </div>
  )
}
