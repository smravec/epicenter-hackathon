import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Memo, { type MemoMood } from './Memo'
import { Icon } from './icons'
import { relTime } from './components'
import { useNow, useStore } from './store'
import { NATIVE_LANGUAGES, TARGET_LANGUAGES, promptFor, type Prompt } from './lib/sentences'
import { speechLocale } from './lib/languages'
import { exerciseFor, gradeAnswer, type ExerciseType, type Graded } from './lib/model'
import { acceptAll, askJudge, type Verdict } from './lib/judge'
import { planSession, sessionQueue } from './lib/session'
import { nextPopup } from './lib/schedule'
import type { Phrase } from './types'
import { useAnalysis } from './analysis'
import { fetchPractice } from './practiceSentences'

// ---------- opening the pop-up: by button or by schedule ----------

const Ctx = createContext<{ open: () => void; openWith: (ids: string[]) => void } | null>(null)
export const usePractice = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('usePractice outside PracticeProvider')
  return c
}

export function PracticeProvider({ children }: { children: ReactNode }) {
  const { state, dispatch } = useStore()
  const now = useNow(10_000)
  const [queue, setQueue] = useState<string[] | null>(null)

  const open = useCallback(() => setQueue(sessionQueue(state.phrases, Date.now(), state.settings)), [state.phrases, state.settings])
  // Practise specific phrases now (e.g. from the dashboard); grading and scheduling are the same as a normal session.
  const openWith = useCallback((ids: string[]) => setQueue(ids), [])
  const close = () => {
    setQueue(null)
    dispatch({ type: 'practiceClosed' })
  }

  // Study schedule: within the day's window, the pop-up opens every set interval
  // (counted from when it was last closed) as long as there is something to practise.
  useEffect(() => {
    if (queue) return
    const s = state.settings
    if (s.paused) return
    const at = nextPopup(now, s, state.practiceClosedAt ?? 0)
    if (at === null || at > now) return
    if (planSession(state.phrases, now, s).session.length) open()
  }, [now, queue, state.phrases, state.settings, state.practiceClosedAt, open])

  return (
    <Ctx.Provider value={{ open, openWith }}>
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

// ---------- the practice screen ----------

type Outcome = 'correct' | 'missed' | 'removed' | 'learnt' | 'skipped'

function PracticeModal({ queue: initial, onClose }: { queue: string[]; onClose: () => void }) {
  const { state, dispatch } = useStore()
  // Duolingo-style: a missed phrase goes back to the end of the session until it is answered right.
  const [queue, setQueue] = useState(initial)
  const [answered, setAnswered] = useState<Set<string>>(() => new Set())
  const [i, setI] = useState(0)
  const [outcomes, setOutcomes] = useState<Outcome[]>([])
  const phrase = state.phrases.find((p) => p.id === queue[i])
  // A phrase without a sentence of its own yet gets one written before its card shows.
  const { configured } = useAnalysis()
  const [writtenFor, setWrittenFor] = useState<Set<string>>(() => new Set())
  const needsSentence = !!phrase && configured === true && !phrase.practice?.[state.settings.native]?.length && !writtenFor.has(phrase.id)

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
  const progress = queue.length ? (Math.min(i, queue.length) / queue.length) * 100 : 0

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal practice" role="dialog" aria-modal="true" aria-label="Speaking practice">
        <header className="modal-head">
          <button className="icon-btn" onClick={onClose} aria-label="Close practice">
            <Icon name="close" />
          </button>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} aria-label="Session progress">
            <span style={{ width: `${progress}%` }} />
          </div>
          <span className="progress-count">{!done && queue.length > 0 ? `${i + 1} / ${queue.length}` : queue.length ? 'Done' : ''}</span>
        </header>

        {queue.length === 0 ? (
          <div className="modal-body center">
            <Memo mood="thinking" size={150} />
            <p className="big">Nothing to practise yet</p>
            <p className="muted">
              <Link to="/meetings" onClick={onClose}>
                Add a meeting or load the demo data
              </Link>
              , or add an expression in your{' '}
              <Link to="/vocabulary" onClick={onClose}>
                vocabulary
              </Link>
              .
            </p>
          </div>
        ) : done ? (
          <Summary outcomes={outcomes} onClose={onClose} />
        ) : phrase && needsSentence ? (
          <Writing key={phrase.id} phrase={phrase} onDone={() => setWrittenFor((x) => new Set(x).add(phrase.id))} />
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
            onSkip={() => advance('skipped')}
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

function Writing({ phrase, onDone }: { phrase: Phrase; onDone: () => void }) {
  const { state, dispatch } = useStore()
  useEffect(() => {
    let alive = true
    fetchPractice(state, [phrase]).then((entries) => {
      if (!alive) return
      if (entries) dispatch({ type: 'addPractice', native: state.settings.native, entries })
      onDone()
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phrase.id])
  return (
    <div className="modal-body center">
      <Memo mood="thinking" size={90} />
      <p className="muted">Writing a sentence from your meetings…</p>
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
  onSkip,
}: {
  phrase: Phrase
  onAnswer: (graded: Graded, exercise: ExerciseType, said: string, sentence?: number) => void
  onRemove: () => void
  onLearnt: () => void
  onSkip: () => void
}) {
  const { settings, model } = useStore().state
  const [prompt] = useState<Prompt>(() => promptFor(phrase, settings.native))
  // Birdbrain picks how much help to give: the phrase shown, shown with a gap, or hidden.
  const [exercise] = useState(() => exerciseFor(model, phrase.text, Date.now()))
  const targetName = TARGET_LANGUAGES[settings.target] ?? settings.target
  const [said, setSaid] = useState<string | null>(null)
  const [typing, setTyping] = useState(false)
  const [typed, setTyped] = useState('')
  // Hints appear only on request: 1 = the phrase with a gap, 2 = the whole phrase (counts as the easiest exercise).
  const [hint, setHint] = useState<0 | 1 | 2>(0)
  const partial = exercise.type === 'gap' ? exercise.shown : null
  const [revealed, setRevealed] = useState(false) // couldn't recall it: the answer is shown and the card counts as missed
  const speech = useSpeech(speechLocale(settings.target), (t) => setSaid(t))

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
  const type: ExerciseType = hint === 2 ? 'repeat' : hint === 1 ? 'gap' : 'recall'
  const sentence = prompt.index >= 0 ? prompt.index : undefined
  const [nb, np, na] = prompt.native

  // Memo coaches through the card: listening, then celebrating or encouraging.
  const [mood, line]: [MemoMood, string] = revealed
    ? ['encouraging', "No worries. Say it aloud once, and we'll come back to it."]
    : said !== null
      ? correct
        ? ['celebrating', 'Spot on. Let’s make it stick!']
        : ['encouraging', 'Almost! Try it in a different sentence.']
      : speech.listening
        ? ['listening', 'I’m listening…']
        : hint
          ? ['thinking', 'Here’s the phrase. Now put it in the sentence.']
          : ['practising', `Say it in ${targetName}. Take your time.`]

  return (
    <>
      <div className="modal-body">
        <div className="coach">
          <Memo mood={mood} size={56} />
          <p className="coach-line" aria-live="polite" key={line}>
            {line}
          </p>
        </div>

        <p className="eyebrow">
          {prompt.gap ? `Fill the gap in ${targetName}` : `${NATIVE_LANGUAGES[settings.native] ?? settings.native} → ${targetName}`}
        </p>
        <p className="native" lang={prompt.gap ? settings.target : settings.native}>
          {nb}
          <u>{np}</u>
          {na}
        </p>
        <p className="muted small">{prompt.gap ? 'Say the whole sentence with the missing expression.' : "Say it in English. The underlined part is the expression you're learning."}</p>


        {revealed ? (
          <div className="result bad">
            <p className="verdict">The correct answer</p>
            <p className="answer-line">
              {prompt.english ? (
                <>
                  {prompt.english[0]}
                  <strong className="target">{prompt.english[1]}</strong>
                  {prompt.english[2]}
                </>
              ) : (
                <strong className="target">{phrase.text}</strong>
              )}
            </p>
            <p className="muted small">This card counts as missed, so it comes back at the end of the session.</p>
          </div>
        ) : said === null ? (
          <div className="answer">
            {speech.supported && !typing && (
              <>
                <button
                  className={speech.listening ? 'mic on' : 'mic'}
                  onClick={speech.listening ? speech.stop : speech.start}
                  aria-label={speech.listening ? 'Stop listening' : 'Start speaking'}
                  aria-pressed={speech.listening}
                >
                  <span className="ring" aria-hidden="true" />
                  <span className="ring r2" aria-hidden="true" />
                  <Icon name="mic" size={34} />
                </button>
                <div className={speech.listening ? 'waves on' : 'waves'} aria-hidden="true">
                  {Array.from({ length: 9 }, (_, k) => (
                    <span key={k} style={{ animationDelay: `${(k % 5) * 0.11}s` }} />
                  ))}
                </div>
                <p className="mic-label">{speech.listening ? 'Listening… tap to stop' : 'Tap and speak'}</p>
                {speech.interim && <p className="interim">“{speech.interim}”</p>}
                {speech.error && <p className="error">{speech.error}</p>}
              </>
            )}
            {(typing || !speech.supported) && (
              <form
                className="typed"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (typed.trim()) setSaid(typed.trim())
                }}
              >
                {!speech.supported && <p className="muted small">Speech recognition isn't available in this browser (try Chrome or Safari). Type your answer instead.</p>}
                <input autoFocus aria-label={`Your ${targetName} sentence`} placeholder={`Type the ${targetName} sentence`} value={typed} onChange={(e) => setTyped(e.target.value)} />
                <button disabled={!typed.trim()}>Check</button>
              </form>
            )}
            <div className="answer-tools">
              {/* The hint takes the button's place, so nothing above or below it moves. */}
              {hint === 0 ? (
                <button className="chip" onClick={() => setHint(partial ? 1 : 2)}>
                  <Icon name="bulb" size={16} /> Show the hint
                </button>
              ) : (
                <span className="hint-chip" aria-live="polite">
                  <Icon name="bulb" size={16} />
                  <strong>“{hint === 1 && partial ? partial : phrase.text}”</strong>
                  {hint === 1 && (
                    <button className="link inline-link" onClick={() => setHint(2)}>
                      show all
                    </button>
                  )}
                </span>
              )}
              {speech.supported && !typing && (
                <button className="chip" onClick={() => setTyping(true)}>
                  <Icon name="keyboard" size={16} /> Type instead
                </button>
              )}
              <button
                className="chip"
                onClick={() => {
                  speech.stop()
                  setRevealed(true)
                }}
              >
                <Icon name="eye" size={16} /> Show the answer
              </button>
            </div>
          </div>
        ) : (
          <Result said={said} graded={graded!} phrase={phrase.text} english={prompt.english} checking={checking} check={current} />
        )}
      </div>

      <footer className="modal-foot">
        <div className="secondary-actions">
          <button className="link danger" onClick={onRemove} title="Take this expression out of your study plan">
            <Icon name="trash" size={15} /> Remove from study plan
          </button>
          <button className="link" onClick={onLearnt} title="You already know it: move it to Learnt">
            <Icon name="check" size={15} /> Mark as learnt
          </button>
        </div>
        {said === null && !revealed && (
          <div className="primary-actions">
            <button
              className="ghost"
              onClick={() => {
                speech.stop()
                onSkip()
              }}
              title="Skip this sentence without counting it"
            >
              Next <Icon name="arrow" size={18} />
            </button>
          </div>
        )}
        {revealed && (
          <div className="primary-actions">
            <button autoFocus onClick={() => onAnswer(gradeAnswer(phrase.text, ''), type, '', sentence)}>
              Next <Icon name="arrow" size={18} />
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
              Next <Icon name="arrow" size={18} />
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
        {check?.verdict?.accept ? (
          <>
            <Icon name="check" size={18} /> Close enough for “{phrase}”
          </>
        ) : correct ? (
          <>
            <Icon name="check" size={18} /> You used “{phrase}”
          </>
        ) : (
          `The expression is “${phrase}”. Missing: ${missed.map((w) => `“${w}”`).join(', ')}`
        )}
      </p>
      {check?.verdict && <p className="muted small">{check.verdict.reason}</p>}
      {check?.error && <p className="error small">Close-enough check unavailable: {check.error}</p>}
      {typos.length > 0 && <p className="muted small">Close: {typos.map((t) => `“${t.said}” → “${t.word}”`).join(', ')}</p>}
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
  const { state } = useStore()
  const now = useNow()
  const n = (o: Outcome) => outcomes.filter((x) => x === o).length
  const parts = [
    [n('correct'), 'correct'],
    [n('missed'), 'to revisit'],
    [n('learnt'), 'already known'],
    [n('removed'), 'set aside'],
    [n('skipped'), 'skipped'],
  ].filter(([c]) => c) as [number, string][]
  // The next repetition the memory model scheduled, across all expressions in study.
  const next = state.phrases
    .filter((p) => p.status === 'active' && p.nextDue)
    .map((p) => p.nextDue!)
    .sort((a, b) => a - b)[0]
  return (
    <>
      <div className="modal-body center">
        <Memo mood="celebrating" size={170} className="pop" />
        <p className="big">Nicely done!</p>
        <div className="summary-chips">
          {parts.map(([c, l]) => (
            <span key={l} className="pill">
              <strong>{c}</strong> {l}
            </span>
          ))}
        </div>
        {next && (
          <p className="next-rep">
            <Icon name="clock" size={16} /> Next repetition {relTime(next, now) === 'due now' ? 'is ready now' : relTime(next, now)}
          </p>
        )}
        <p className="muted small">Expressions you found tricky come back sooner; the ones you know wait longer. That's how they stick.</p>
      </div>
      <footer className="modal-foot end">
        <button autoFocus onClick={onClose}>
          Done
        </button>
      </footer>
    </>
  )
}
