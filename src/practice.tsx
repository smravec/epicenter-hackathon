import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Memo, { type MemoMood } from './Memo'
import { Icon, type IconName } from './icons'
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


// The browser ends recognition at the first short pause. Listen continuously instead and stop
// only after this much silence once the learner has started speaking (or after NO_SPEECH_MS of nothing).
const SILENCE_MS = 2500
const NO_SPEECH_MS = 8000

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
    r.continuous = true
    let finalText = ''
    let lastText = ''
    let timer: ReturnType<typeof setTimeout> | undefined
    const waitFor = (ms: number) => {
      clearTimeout(timer)
      timer = setTimeout(() => r.stop(), ms)
    }
    waitFor(NO_SPEECH_MS)
    r.onresult = (e) => {
      waitFor(SILENCE_MS)
      let text = ''
      for (let i = 0; i < e.results.length; i++) text += (i && !/\s$/.test(text) ? ' ' : '') + e.results[i][0].transcript.trim()
      setInterim(text)
      lastText = text
      if (e.results[e.results.length - 1].isFinal) finalText = text
    }
    r.onerror = (e) =>
      setError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone access is blocked. Allow it in the browser, or type your answer.' : e.error === 'no-speech' ? 'No speech heard. Try again.' : `Speech recognition error: ${e.error}`)
    r.onend = () => {
      clearTimeout(timer)
      setListening(false)
      // Some browsers (Safari) end without marking the text final: grade what was shown instead.
      const text = (lastText || finalText).trim()
      if (text) onFinal(text)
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

type Outcome = 'correct' | 'helped' | 'missed' | 'removed' | 'learnt' | 'skipped'

function PracticeModal({ queue: initial, onClose }: { queue: string[]; onClose: () => void }) {
  const { state, dispatch } = useStore()
  // Duolingo-style: a missed phrase goes back to the end of the session until it is answered right.
  const [queue] = useState(initial)
  const [answered, setAnswered] = useState<Set<string>>(() => new Set())
  const [i, setI] = useState(0)
  const [outcomes, setOutcomes] = useState<{ o: Outcome; text: string }[]>([])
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
    const text = phrase?.text ?? ''
    setOutcomes((x) => [...x, { o, text }])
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
            onFinish={(solved, first, exercise, sentence) => {
              // The memory model learns from the first answer; help afterwards doesn't count as knowing it.
              dispatch({ type: 'review', id: phrase.id, graded: first.graded, exercise, firstTry: !answered.has(phrase.id), said: first.said, sentence })
              setAnswered((x) => new Set(x).add(phrase.id))
              advance(first.graded.correct ? 'correct' : solved ? 'helped' : 'missed')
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

/** Longest wait for a sentence to be written before the card shows without one. */
const WRITING_MAX_MS = 6000

function Writing({ phrase, onDone }: { phrase: Phrase; onDone: () => void }) {
  const { state, dispatch } = useStore()
  useEffect(() => {
    let alive = true
    // A slow answer must not hold up the session: after WRITING_MAX_MS the card shows anyway,
    // and a sentence that arrives later is still kept for next time.
    const timer = setTimeout(() => alive && ((alive = false), onDone()), WRITING_MAX_MS)
    fetchPractice(state, [phrase]).then((entries) => {
      if (entries) dispatch({ type: 'addPractice', native: state.settings.native, entries })
      if (!alive) return
      alive = false
      clearTimeout(timer)
      onDone()
    })
    return () => {
      alive = false
      clearTimeout(timer)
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

// One expression, up to three attempts: say it; try again with the expression shown;
// listen to the model sentence and repeat it. A right answer gets five stars and moves on
// by itself; after the third miss the sentence is played once more and the session moves on.
type Step = 'recall' | 'hint' | 'listen'
/** How long a right answer stays on screen before the next expression (Next skips the wait). */
const PASS_MS = 6000
const STEPS: Step[] = ['recall', 'hint', 'listen']
type Finish = (solved: boolean, first: { graded: Graded; said: string }, exercise: ExerciseType, sentence?: number) => void

/** Reads a sentence aloud in the language being learnt; calls onEnd once, even where the browser has no voices. */
function speak(text: string, lang: string, onEnd: () => void) {
  let done = false
  const end = () => {
    if (done) return
    done = true
    onEnd()
  }
  const fallback = setTimeout(end, 1500 + text.split(/\s+/).length * 420)
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
  if (!synth) return () => clearTimeout(fallback)
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang
  u.rate = 0.92
  const voice = synth.getVoices().find((v) => v.lang === lang) ?? synth.getVoices().find((v) => v.lang.startsWith(lang.slice(0, 2)))
  if (voice) u.voice = voice
  u.onend = () => {
    clearTimeout(fallback)
    setTimeout(end, 300)
  }
  synth.speak(u)
  return () => {
    clearTimeout(fallback)
    synth.cancel()
  }
}

function Stars() {
  return (
    <div className="stars" aria-label="Five stars">
      {Array.from({ length: 5 }, (_, k) => (
        <span key={k} style={{ animationDelay: `${k * 0.07}s` }}>
          ★
        </span>
      ))}
    </div>
  )
}

function Card({
  phrase,
  onFinish,
  onRemove,
  onLearnt,
  onSkip,
}: {
  phrase: Phrase
  onFinish: Finish
  onRemove: () => void
  onLearnt: () => void
  onSkip: () => void
}) {
  const { settings, model } = useStore().state
  const [prompt] = useState<Prompt>(() => promptFor(phrase, settings.native))
  // Birdbrain's pick only decides how much the first hint gives away (part of the phrase or all of it).
  const [exercise] = useState(() => exerciseFor(model, phrase.text, Date.now()))
  const partial = exercise.type === 'gap' ? exercise.shown : null
  const targetName = TARGET_LANGUAGES[settings.target] ?? settings.target
  const lang = speechLocale(settings.target)
  const modelSentence = prompt.english ? prompt.english.join('') : phrase.text
  const sentence = prompt.index >= 0 ? prompt.index : undefined

  const [step, setStep] = useState<Step>('recall')
  const [hint, setHint] = useState<0 | 1 | 2>(0) // on the first attempt only, on request
  const [said, setSaid] = useState<string | null>(null)
  const [lastMiss, setLastMiss] = useState<string | null>(null)
  const [typing, setTyping] = useState(false)
  const [typed, setTyped] = useState('')
  const [first, setFirst] = useState<{ graded: Graded; said: string } | null>(null)
  const [result, setResult] = useState<'pass' | 'fail' | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const [heard, setHeard] = useState(false) // the model sentence has been played on the listen step
  const speech = useSpeech(lang, (t) => setSaid(t))
  const exerciseType: ExerciseType = hint === 2 ? 'repeat' : hint === 1 ? 'gap' : 'recall'

  const strict = said === null ? null : gradeAnswer(phrase.text, said, prompt.english?.[1])
  // Strict miss: ask Claude whether the phrase is there in a close-enough form ("go over this" for "go over it").
  const [check, setCheck] = useState<{ said: string; verdict?: Verdict; error?: string } | null>(null)
  const needsCheck = said !== null && strict !== null && !strict.correct
  useEffect(() => {
    if (!needsCheck || said === null) return
    const ctrl = new AbortController()
    const [nb, np, na] = prompt.native
    askJudge({ phrase: phrase.text, said, prompt: nb + np + na, reference: prompt.english ? prompt.english.join('') : undefined }, ctrl.signal)
      .then((verdict) => setCheck({ said, verdict }))
      .catch((e: Error) => ctrl.signal.aborted || setCheck({ said, error: e.message }))
    return () => ctrl.abort()
  }, [needsCheck, said, phrase.text, prompt])
  const current = check && check.said === said ? check : null
  const checking = needsCheck && !current
  const graded = strict && current?.verdict?.accept ? acceptAll(strict) : strict

  const play = (then?: () => void) => {
    setSpeaking(true)
    return speak(modelSentence, lang, () => {
      setSpeaking(false)
      then?.()
    })
  }
  // Calls onFinish once, whether from the timer or the Next button.
  const onFinishRef = useRef(onFinish)
  onFinishRef.current = onFinish
  const finished = useRef(false)
  const finish = useRef<Finish>((...args) => {
    if (finished.current) return
    finished.current = true
    onFinishRef.current(...args)
  })

  // Each answer is judged once: right moves on with five stars, wrong goes to the next step.
  useEffect(() => {
    if (said === null || checking || !graded || result) return
    if (!first) setFirst({ graded, said })
    if (graded.correct) {
      setResult('pass')
      return
    }
    setLastMiss(said)
    setSaid(null)
    setTyped('')
    if (step === 'recall') setStep('hint')
    else if (step === 'hint') {
      setStep('listen')
      setHeard(false)
    } else setResult('fail')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [said, checking, graded?.correct])

  // Right: five stars, then on by itself. Third miss: the sentence once more, then on.
  useEffect(() => {
    if (!result || !first) return
    if (result === 'pass') {
      const t = setTimeout(() => finish.current(true, first, exerciseType, sentence), PASS_MS)
      return () => clearTimeout(t)
    }
    let t: ReturnType<typeof setTimeout> | undefined
    const stop = play(() => (t = setTimeout(() => finish.current(false, first, exerciseType, sentence), 700)))
    return () => {
      stop?.()
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, first])

  // Entering the listen step plays the model sentence, then asks for a repeat.
  useEffect(() => {
    if (step !== 'listen' || heard || result) return
    return play(() => setHeard(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])
  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  const attempt = STEPS.indexOf(step) + 1
  const [nb, np, na] = prompt.native
  const canAnswer = !result && !checking && said === null && !(step === 'listen' && speaking && !heard)

  const [mood, line]: [MemoMood, string] =
    result === 'pass'
      ? ['celebrating', 'Correct! Five stars.']
      : result === 'fail'
        ? ['encouraging', 'Listen once more. We’ll come back to it.']
        : checking
          ? ['thinking', 'Let me check that…']
          : speech.listening
            ? ['listening', 'I’m listening…']
            : step === 'listen'
              ? speaking
                ? ['practising', 'Listen to me…']
                : ['practising', 'Now repeat after me.']
              : step === 'hint'
                ? ['encouraging', 'Try again using this expression.']
                : ['practising', `Say it in ${targetName}.`]

  const sentenceLine = prompt.english ? (
    <>
      {prompt.english[0]}
      <strong className="target">{prompt.english[1]}</strong>
      {prompt.english[2]}
    </>
  ) : (
    <strong className="target">{phrase.text}</strong>
  )

  return (
    <>
      <div className="modal-body">
        <div className="coach">
          <Memo mood={mood} size={56} />
          <p className="coach-line" aria-live="polite" key={line}>
            {line}
          </p>
          <span className="attempts" aria-label={`Attempt ${attempt} of 3`}>
            {STEPS.map((s, k) => (
              <span key={s} className={k < attempt ? 'on' : ''} />
            ))}
          </span>
        </div>

        <p className="eyebrow">{`${NATIVE_LANGUAGES[settings.native] ?? settings.native} → ${targetName}`}</p>
        <p className="native" lang={settings.native}>
          {nb}
          <u>{np}</u>
          {na}
        </p>

        {result === 'pass' ? (
          <div className="step-box pass">
            <Stars />
            <p className="step-title">Correct!</p>
            <p className="answer-line pass-line">{sentenceLine}</p>
          </div>
        ) : result === 'fail' ? (
          <div className="step-box listen">
            <p className="step-title">
              <Icon name="volume" size={18} /> Listen to me
            </p>
            <p className="answer-line">{sentenceLine}</p>
          </div>
        ) : step === 'hint' ? (
          <div className="step-box">
            <p className="step-title">Try again using</p>
            <p className="step-phrase">“{phrase.text}”</p>
            {lastMiss && <p className="muted small">You said “{lastMiss}”</p>}
          </div>
        ) : step === 'listen' ? (
          <div className="step-box listen">
            <p className="step-title">
              <button className="icon-btn" onClick={() => play(() => setHeard(true))} aria-label="Play the sentence again" disabled={speaking}>
                <Icon name="volume" size={18} />
              </button>
              {speaking ? 'Listen to me…' : 'Now repeat it'}
            </p>
            <p className="answer-line">{sentenceLine}</p>
          </div>
        ) : null}

        {checking && (
          <p className="verdict checking">
            <span className="spinner" /> Checking “{said}”…
          </p>
        )}

        {!result && (
          <div className="answer">
            {speech.supported && !typing && (
              <>
                <button
                  className={speech.listening ? 'mic on' : 'mic'}
                  onClick={speech.listening ? speech.stop : speech.start}
                  aria-label={speech.listening ? 'Stop listening' : 'Start speaking'}
                  aria-pressed={speech.listening}
                  disabled={!canAnswer && !speech.listening}
                >
                  <span className="ring" aria-hidden="true" />
                  <span className="ring r2" aria-hidden="true" />
                  <Icon name="mic" size={30} />
                </button>
                <p className="mic-label">{speech.listening ? 'Listening… tap to stop' : speech.interim ? `“${speech.interim}”` : 'Tap and speak'}</p>
                {speech.error && <p className="error">{speech.error}</p>}
              </>
            )}
            {(typing || !speech.supported) && (
              <form
                className="typed"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (typed.trim() && canAnswer) setSaid(typed.trim())
                }}
              >
                {!speech.supported && <p className="muted small">Speech recognition isn't available in this browser (try Chrome or Safari). Type your answer instead.</p>}
                <input autoFocus aria-label={`Your ${targetName} sentence`} placeholder={`Type the ${targetName} sentence`} value={typed} onChange={(e) => setTyped(e.target.value)} />
                <button disabled={!typed.trim() || !canAnswer}>Check</button>
              </form>
            )}
            <div className="answer-tools">
              {step === 'recall' &&
                (hint === 0 ? (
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
                ))}
              {speech.supported && !typing && (
                <button className="chip" onClick={() => setTyping(true)}>
                  <Icon name="keyboard" size={16} /> Type instead
                </button>
              )}
              {lastMiss && !typing && (
                <button
                  className="chip"
                  title="Speech recognition misheard you"
                  onClick={() => setSaid(modelSentence)}
                >
                  <Icon name="check" size={16} /> I said it right
                </button>
              )}
            </div>
          </div>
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
        {result === 'pass' && first && (
          <div className="primary-actions">
            <button autoFocus className="next-timed" style={{ animationDuration: `${PASS_MS}ms` }} onClick={() => finish.current(true, first, exerciseType, sentence)}>
              Next <Icon name="arrow" size={18} />
            </button>
          </div>
        )}
        {!result && (
          <div className="primary-actions">
            <button
              className="ghost"
              onClick={() => {
                speech.stop()
                window.speechSynthesis?.cancel()
                onSkip()
              }}
              title="Skip this sentence without counting it"
            >
              Next <Icon name="arrow" size={18} />
            </button>
          </div>
        )}
      </footer>
    </>
  )
}

// Encouragement after a session, by the share of expressions said right on the first try.
const CHEERS: { min: number; title: string; lines: string[] }[] = [
  { min: 0.8, title: 'Brilliant!', lines: ['You sound like a natural. These expressions are becoming yours.', 'Almost everything on the first try. Your next meeting is going to feel easy.'] },
  { min: 0.5, title: 'Great progress!', lines: ['More than half on the first try. A few more rounds and they’ll come without thinking.', 'You’re getting there. Each session makes these phrases more automatic.'] },
  { min: 0, title: 'Good effort!', lines: ['Every phrase you practised today will be easier tomorrow. Keep going!', 'Tricky ones today are tomorrow’s easy wins. Small steps add up.'] },
]

function Summary({ outcomes, onClose }: { outcomes: { o: Outcome; text: string }[]; onClose: () => void }) {
  const { state } = useStore()
  const now = useNow()
  const of = (o: Outcome) => outcomes.filter((x) => x.o === o).map((x) => x.text)
  const groups: { key: string; label: string; tone: string; icon: IconName; items: string[] }[] = [
    { key: 'first', label: 'Right on the first try', tone: 'good', icon: 'check', items: of('correct') },
    { key: 'hint', label: 'Right with a hint', tone: 'help', icon: 'bulb', items: of('helped') },
    { key: 'missed', label: 'Missed', tone: 'miss', icon: 'refresh', items: of('missed') },
  ]
  const answered = groups.reduce((n, g) => n + g.items.length, 0)
  const ratio = answered ? groups[0].items.length / answered : 0
  const cheer = CHEERS.find((c) => ratio >= c.min)!
  const [line] = useState(() => cheer.lines[Math.floor(Math.random() * cheer.lines.length)])
  const others = (
    [
      [of('learnt').length, 'marked as learnt'],
      [of('removed').length, 'removed from the study plan'],
      [of('skipped').length, 'skipped'],
    ] as [number, string][]
  ).filter(([c]) => c)
  // The next repetition the memory model scheduled, across all expressions in study.
  const next = state.phrases
    .filter((p) => p.status === 'active' && p.nextDue)
    .map((p) => p.nextDue!)
    .sort((a, b) => a - b)[0]
  return (
    <>
      <div className="modal-body center summary">
        <Memo mood={ratio >= 0.5 || !answered ? 'celebrating' : 'encouraging'} size={110} className="pop" />
        <p className="big">{answered ? cheer.title : 'Session done'}</p>
        <p className="cheer">{answered ? line : 'Every session counts. Come back tomorrow for a few more.'}</p>
        {answered > 0 && (
          <div className="session-results">
            {groups.map((g) => (
              <div key={g.key} className={`session-result ${g.tone}`}>
                <span className="session-result-head">
                  <Icon name={g.icon} size={16} /> {g.label}
                </span>
                <strong>{g.items.length}</strong>
                <span className="session-result-items">{g.items.length ? g.items.map((t) => `“${t}”`).join(', ') : '—'}</span>
              </div>
            ))}
          </div>
        )}
        {others.length > 0 && <p className="muted small">Also: {others.map(([c, l]) => `${c} ${l}`).join(', ')}.</p>}
        {next && (
          <p className="next-rep">
            <Icon name="clock" size={16} /> Next repetition {relTime(next, now) === 'due now' ? 'is ready now' : relTime(next, now)}
          </p>
        )}
      </div>
      <footer className="modal-foot end">
        <button autoFocus onClick={onClose}>
          Done
        </button>
      </footer>
    </>
  )
}
