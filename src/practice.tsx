import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useNow, useStore } from './store'
import { NATIVE_LANGUAGES, TARGET_LANGUAGES, promptFor, type Prompt } from './lib/sentences'
import { exerciseFor, gradeAnswer, type ExerciseType, type Graded } from './lib/model'
import { acceptAll, askJudge, type Verdict } from './lib/judge'
import { planSession, sessionQueue } from './lib/session'
import type { Phrase, Settings } from './types'

// ---------- opening the pop-up: by button or by schedule ----------

const Ctx = createContext<{ open: () => void } | null>(null)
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

  const open = useCallback(() => setQueue(sessionQueue(state.phrases, Date.now(), state.settings)), [state.phrases, state.settings])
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
      setError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone access is blocked. Allow it in the browser, or type your answer.' : e.error === 'no-speech' ? 'No speech heard. Try again.' : `Speech recognition error: ${e.error}`)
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

// ---------- the pop-up ----------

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
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const advance = (o: Outcome) => {
    setOutcomes((x) => [...x, o])
    setI((x) => x + 1)
  }

  const done = i >= queue.length

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Practice">
        <header className="modal-head">
          <div>
            <strong>Practice</strong>
            {!done && queue.length > 0 && (
              <span className="muted small">
                {' '}
                · {i + 1} of {queue.length}
              </span>
            )}
          </div>
          <button className="link close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        {queue.length > 0 && (
          <div className="progress">
            <span style={{ width: `${(Math.min(i, queue.length) / queue.length) * 100}%` }} />
          </div>
        )}

        {queue.length === 0 ? (
          <div className="modal-body center">
            <p>Nothing to study yet.</p>
            <p className="muted small">
              <Link to="/calls" onClick={onClose}>
                Upload a call or load the demo data
              </Link>
              , or add a phrase on the{' '}
              <Link to="/study" onClick={onClose}>
                study list
              </Link>
              .
            </p>
          </div>
        ) : done ? (
          <Summary outcomes={outcomes} onClose={onClose} />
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

  const strict = said === null ? null : gradeAnswer(phrase.text, said)
  // Strict miss: ask Claude whether the phrase is there in a close-enough form ("go over this" for "go over it").
  const [check, setCheck] = useState<{ said: string; verdict?: Verdict; error?: string } | null>(null)
  const needsCheck = said !== null && strict !== null && !strict.correct
  useEffect(() => {
    if (!needsCheck || said === null) return
    const ctrl = new AbortController()
    const [nb, np, na] = prompt.native
    const ref = prompt.english
    askJudge({ phrase: phrase.text, said, prompt: nb + np + na, reference: ref ? ref.join('') : undefined }, ctrl.signal)
      .then((verdict) => setCheck({ said, verdict }))
      .catch((e: Error) => ctrl.signal.aborted || setCheck({ said, error: e.message }))
    return () => ctrl.abort()
  }, [needsCheck, said, phrase.text, prompt])
  const current = check && check.said === said ? check : null
  const checking = needsCheck && !current
  const graded = strict && current?.verdict?.accept ? acceptAll(strict) : strict
  const correct = !!graded?.correct
  const type: ExerciseType = hint ? 'repeat' : exercise.type
  const sentence = prompt.index >= 0 ? prompt.index : undefined
  const [nb, np, na] = prompt.native

  return (
    <>
      <div className="modal-body">
        <p className="eyebrow">Say it in {targetName}</p>
        <p className="native" lang={settings.native}>
          {nb}
          <u>{np}</u>
          {na}
        </p>
        <p className="muted small">
          {NATIVE_LANGUAGES[settings.native]} → {targetName} · the underlined part is the phrase you're studying{' '}
          {hint ? (
            <strong className="hint">“{phrase.text}”</strong>
          ) : exercise.shown ? (
            <>
              <strong className="hint">“{exercise.shown}”</strong>{' '}
              {exercise.type === 'gap' && (
                <button className="link inline-link" onClick={() => setHint(true)}>
                  show all
                </button>
              )}
            </>
          ) : (
            <button className="link inline-link" onClick={() => setHint(true)}>
              show phrase
            </button>
          )}
        </p>

        {revealed ? (
          <div className="result bad">
            <p className="verdict">The correct answer</p>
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
            <p className="muted small">Say it aloud once. This card counts as missed, so it comes back at the end of the session.</p>
          </div>
        ) : said === null ? (
          <div className="answer">
            {speech.supported && !typing && (
              <>
                <button className={speech.listening ? 'mic on' : 'mic'} onClick={speech.listening ? speech.stop : speech.start}>
                  <span className="dot" />
                  {speech.listening ? 'Listening… tap to stop' : 'Tap and speak'}
                </button>
                {speech.interim && <p className="interim">“{speech.interim}”</p>}
                {speech.error && <p className="error">{speech.error}</p>}
              </>
            )}
            {(typing || !speech.supported) ? (
              <form
                className="typed"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (typed.trim()) setSaid(typed.trim())
                }}
              >
                {!speech.supported && <p className="muted small">Speech recognition isn't available in this browser (try Chrome or Safari). Type your answer instead.</p>}
                <input autoFocus placeholder={`Type the ${targetName} sentence`} value={typed} onChange={(e) => setTyped(e.target.value)} />
                <button disabled={!typed.trim()}>Check</button>
              </form>
            ) : (
              <button className="link" onClick={() => setTyping(true)}>
                Type instead
              </button>
            )}
            <button className="link reveal" onClick={() => { speech.stop(); setRevealed(true) }}>
              Show the correct answer
            </button>
          </div>
        ) : (
          <Result said={said} graded={graded!} phrase={phrase.text} english={prompt.english} checking={checking} check={current} />
        )}
      </div>

      <footer className="modal-foot">
        <div className="secondary-actions">
          <button className="link danger" onClick={onRemove} title="Take this phrase out of your study list">
            Remove from study
          </button>
          <button className="link" onClick={onLearnt} title="You already know it: move it to Learnt">
            Mark as learnt
          </button>
        </div>
        {revealed && (
          <div className="primary-actions">
            <button autoFocus onClick={() => onAnswer(gradeAnswer(phrase.text, ''), type, '', sentence)}>
              Next
            </button>
          </div>
        )}
        {said !== null && !revealed && (
          <div className="primary-actions">
            {!correct && (
              <>
                <button className="ghost" onClick={() => setSaid(null)}>
                  Try again
                </button>
                <button
                  className="ghost"
                  onClick={() => onAnswer({ correct: true, marks: graded!.marks.map((m) => ({ ...m, mark: m.mark === 'missed' ? 'right' : m.mark })) }, type, said, sentence)}
                  title="Speech recognition misheard you"
                >
                  I said it right
                </button>
              </>
            )}
            <button autoFocus disabled={checking} onClick={() => onAnswer(graded!, type, said, sentence)}>
              Next
            </button>
          </div>
        )}
      </footer>
    </>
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

function Result({
  said,
  graded,
  phrase,
  english,
  checking,
  check,
}: {
  said: string
  graded: Graded
  phrase: string
  english: Prompt['english']
  checking: boolean
  check: { verdict?: Verdict; error?: string } | null
}) {
  const correct = graded.correct
  if (checking)
    return (
      <div className="result">
        <p className="verdict">
          <span className="spinner" /> Not an exact match. Checking whether “{said}” is close enough…
        </p>
      </div>
    )
  const missed = graded.marks.filter((m) => m.mark === 'missed').map((m) => m.word)
  const typos = graded.marks.filter((m) => m.mark === 'typo')
  return (
    <div className={correct ? 'result good' : 'result bad'}>
      <p className="verdict">
        {check?.verdict?.accept
          ? '✓ Close enough, you used the phrase'
          : correct
            ? '✓ Correct, you used the phrase'
            : `✗ Not quite: “${phrase}” · missing ${missed.map((w) => `“${w}”`).join(', ')}`}
      </p>
      {check?.verdict && <p className="muted small">{check.verdict.reason}</p>}
      {check?.error && <p className="error small">Close-enough check unavailable: {check.error}</p>}
      {typos.length > 0 && <p className="muted small">Almost: {typos.map((t) => `“${t.said}” → “${t.word}”`).join(', ')}</p>}
      <dl>
        <dt>You said</dt>
        <dd>
          “<Mark text={said} phrase={phrase} tone="good" />”
        </dd>
        {english && (
          <>
            <dt>{correct ? 'Model answer' : 'Correct version'}</dt>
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

function Summary({ outcomes, onClose }: { outcomes: Outcome[]; onClose: () => void }) {
  const n = (o: Outcome) => outcomes.filter((x) => x === o).length
  const parts = [
    [n('correct'), 'correct'],
    [n('missed'), 'missed'],
    [n('learnt'), 'marked as learnt'],
    [n('removed'), 'removed'],
  ].filter(([c]) => c) as [number, string][]
  return (
    <>
      <div className="modal-body center">
        <p className="big">Session done</p>
        <p className="muted">{parts.map(([c, l]) => `${c} ${l}`).join(' · ')}</p>
        <p className="muted small">Missed phrases came back until you got them; the memory model brings weak words back sooner and stretches the gap for words you know.</p>
      </div>
      <footer className="modal-foot end">
        <button autoFocus onClick={onClose}>
          Close
        </button>
      </footer>
    </>
  )
}
