import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Memo, { type MemoMood } from '../Memo'
import { Icon } from '../icons'
import '../landing.css'

// The landing hero. One screen, no scrolling: the pitch on the left and, on the right,
// a looping story in three scenes:
//   1. In a video call you say something clumsily; Memo, the elephant, suggests a better way
//      and adds the expression to your study plan.
//   2. Practice: the expression comes back at growing intervals, each time in a new sentence
//      and a different construction. "Show the hint" reveals it; you need it less every time.
//      A right answer shows the same success state as the app: five stars, Correct!, the sentence
//      with the expression highlighted and a Next button that fills up.
//   3. In a later call you use the expression on your own; Memo says "Well said!" and marks it learnt.

type Card = { fi: string; en: string }
type Expression = {
  hint: string
  intro: { title: string; said: string; better: string }
  cards: Card[]
  outro: { title: string; said: string }
}
const EXPRESSIONS: Expression[] = [
  {
    hint: 'take on (something)',
    intro: {
      title: 'Weekly product sync',
      said: '{In my opinion we must to} move the release for one week.',
      better: '{My take is that} we should push the release back by a week.',
    },
    cards: [
      { fi: 'Mikä on {sinun näkemyksesi} uudesta hinnoittelusta?', en: 'What’s {your take} on the new pricing?' },
      { fi: 'Anna kertoi {oman näkemyksensä} julkaisuaikataulusta.', en: 'Anna shared {her take} on the release schedule.' },
    ],
    outro: { title: 'Hiring plan · 3 weeks later', said: '{My take is that} we should hire another developer.' },
  },
  {
    hint: 'a top priority',
    intro: {
      title: 'Payments roadmap',
      said: 'Card payments are {the most important thing} for now.',
      better: 'Card payments are {a top priority} this quarter.',
    },
    cards: [
      { fi: 'Korttimaksut ovat {ensisijainen prioriteetti} tällä kvartaalilla.', en: 'Card payments are {a top priority} this quarter.' },
      { fi: 'Mikä on {tärkein prioriteettimme} tällä kvartaalilla?', en: 'What’s {our top priority} this quarter?' },
    ],
    outro: { title: 'Q3 planning · 3 weeks later', said: 'Let’s make the KYC fix {a top priority}.' },
  },
]

const REPS = 4
// The demo shows two of the four repetitions: today (with a hint) and day 21 (no hint needed).
// Day 3 and day 8 still fill in on the path below.
const SHOWN = [0, 3]
const cardFor = (expression: Expression, rep: number) => expression.cards[SHOWN.indexOf(rep)]
// When the expression comes back. The gaps grow because each repetition makes it fade more slowly.
const STOPS = [
  { at: 0, label: 'Today' },
  { at: 14, label: 'Day 3' },
  { at: 36, label: 'Day 8' },
  { at: 68, label: 'Day 21' },
  { at: 100, label: 'Learnt' },
]

type Scene = 'intro' | 'practice' | 'outro'
type Phase =
  | 'talk' | 'flag' | 'suggest' | 'added' // intro
  | 'prompt' | 'hint' | 'listen' | 'praise' | 'advance' // practice
  | 'cheer' | 'learnt' // outro
type Step = { loop: number; scene: Scene; rep: number; phase: Phase }

// How long each phase stays on screen. Talking and listening go word by word instead.
const DURATION: Partial<Record<Phase, number>> = {
  flag: 1300, suggest: 2400, added: 2200,
  prompt: 1600, hint: 1800, praise: 3200, advance: 550,
  cheer: 2000, learnt: 3000,
}
const WORD_MS = 230

function next(s: Step): Step {
  switch (s.phase) {
    case 'talk': return s.scene === 'intro' ? { ...s, phase: 'flag' } : { ...s, phase: 'cheer' }
    case 'flag': return { ...s, phase: 'suggest' }
    case 'suggest': return { ...s, phase: 'added' }
    case 'added': return { ...s, scene: 'practice', rep: 0, phase: 'prompt' }
    case 'prompt': return { ...s, phase: s.rep === SHOWN[0] ? 'hint' : 'listen' }
    case 'hint': return { ...s, phase: 'listen' }
    case 'listen': return { ...s, phase: 'praise' }
    case 'praise': return { ...s, phase: 'advance' }
    case 'advance': return s.rep === SHOWN[0] ? { ...s, rep: SHOWN[1], phase: 'prompt' } : { ...s, scene: 'outro', phase: 'talk' }
    case 'cheer': return { ...s, phase: 'learnt' }
    case 'learnt': return { loop: s.loop + 1, scene: 'intro', rep: 0, phase: 'talk' }
  }
}

const split = (text: string) => {
  const m = text.match(/^(.*)\{([^}]+)\}(.*)$/)
  return m ? [m[1], m[2], m[3]] : [text, '', '']
}
const plain = (text: string) => text.replace(/[{}]/g, '')
const firstWords = (text: string, n: number) => plain(text).split(' ').slice(0, n).join(' ')

function useStory() {
  const [step, setStep] = useState<Step>({ loop: 0, scene: 'intro', rep: 0, phase: 'talk' })
  const [words, setWords] = useState(0)
  const expression = EXPRESSIONS[step.loop % EXPRESSIONS.length]
  const spoken =
    step.scene === 'intro' ? expression.intro.said : step.scene === 'outro' ? expression.outro.said : cardFor(expression, step.rep).en
  const total = plain(spoken).split(' ').length
  const wordByWord = step.phase === 'talk' || step.phase === 'listen'

  useEffect(() => {
    if (wordByWord) {
      // The voice comes in a word at a time, the way live captions show it.
      const t =
        words < total
          ? setTimeout(() => setWords((n) => n + 1), WORD_MS)
          : setTimeout(() => {
              setWords(0)
              setStep(next)
            }, 500)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => {
      setWords(0)
      setStep(next)
    }, DURATION[step.phase])
    return () => clearTimeout(t)
  }, [step, words, total, wordByWord])

  return { ...step, expression, words }
}

function Phrase({ text, tone }: { text: string; tone: 'weak' | 'said' | 'none' }) {
  const [b, p, a] = split(text)
  return (
    <>
      {b}
      {tone === 'none' ? p : <mark className={tone}>{p}</mark>}
      {a}
    </>
  )
}

function Meeting({
  title,
  time,
  said,
  words,
  speaking,
  tone,
  memoMood,
  memoActive,
  card,
}: {
  title: string
  time: string
  said: string
  words: number
  speaking: boolean
  tone: 'weak' | 'said' | 'none'
  memoMood: MemoMood
  memoActive: boolean
  card: ReactNode
}) {
  return (
    <div className="meet">
      <div className="meet-top">
        <span className="meet-rec" aria-hidden="true" />
        <span className="meet-title">{title}</span>
        <span className="meet-time">{time}</span>
      </div>

      <div className="meet-grid">
        <div className={`meet-tile you ${speaking ? 'is-speaking' : ''}`}>
          <span className="meet-avatar">You</span>
          <span className="meet-name">You</span>
        </div>
        <div className="meet-tile">
          <span className="meet-avatar a2">A</span>
          <span className="meet-name">Anna</span>
        </div>
        <div className="meet-tile">
          <span className="meet-avatar a3">M</span>
          <span className="meet-name">Mikko</span>
        </div>
        <div className={`meet-tile memo-tile ${memoActive ? 'is-active' : ''}`}>
          <Memo mood={memoMood} size={62} title="" />
          <span className="meet-name">Memo · listening</span>
        </div>
      </div>

      <p className="meet-caption">
        {words > 0 || tone !== 'none' ? (
          <>
            <b>You: </b>
            {words > 0 ? firstWords(said, words) : <Phrase text={said} tone={tone} />}
          </>
        ) : (
          <span className="meet-quiet">Live captions</span>
        )}
      </p>

      <div className="meet-bar" aria-hidden="true">
        <span className="meet-btn">
          <Icon name="mic" size={16} />
        </span>
        <span className="meet-btn">
          <Icon name="video" size={16} />
        </span>
        <span className="meet-btn hang">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M3 14.5c5-4.7 13-4.7 18 0l-2.4 2.4-3.1-1.6v-2.6a12 12 0 0 0-7 0v2.6l-3.1 1.6z" fill="currentColor" stroke="none" />
          </svg>
        </span>
      </div>

      {card}
    </div>
  )
}

function Practice({ step, expression, words }: { step: Step; expression: Expression; words: number }) {
  const { loop, rep, phase } = step
  const card = cardFor(expression, rep)
  const answered = phase === 'praise' || phase === 'advance'
  const done = rep + (answered ? 1 : 0)
  const hinted = rep === SHOWN[0]
  const hintShown = hinted && phase !== 'prompt'
  const [nb, np, na] = split(card.fi)
  const [eb, ep, ea] = split(card.en)

  const [mood, line]: [MemoMood, string] =
    phase === 'hint'
      ? ['thinking', 'Hmm… let me peek at the hint.']
      : phase === 'listen'
        ? ['listening', 'I’m listening…']
        : answered
          ? ['celebrating', !hinted ? 'Correct! No hint needed.' : 'Correct! Five stars.']
          : ['practising', 'Say it in English. Take your time.']

  return (
    <div className="demo-pop">
      <div className="pop-head">
        <div className="pop-progress">
          <span style={{ width: `${(done / REPS) * 100}%` }} />
        </div>
        <span className="pop-count">{STOPS[rep].label}</span>
      </div>

      <div className="pop-coach">
        <Memo mood={mood} size={58} title="" />
        <p className="coach-line" key={line}>
          {line}
        </p>
      </div>

      <div className={`pop-card ${phase === 'advance' ? 'is-leaving' : ''}`} key={`${loop}-${rep}`}>
        <p className="pop-eyebrow">Finnish → English</p>
        <p className="pop-native" lang="fi">
          {nb}
          <u>{np}</u>
          {na}
        </p>

        <div className="pop-hint-row">
          {hintShown ? (
            <p className="pop-hint-chip">
              <Icon name="bulb" size={15} />
              <strong>{expression.hint}</strong>
            </p>
          ) : (
            !answered && (
              <span className="pop-hint-btn">
                <Icon name="bulb" size={15} /> Show the hint
              </span>
            )
          )}
          {phase === 'hint' && <span className="pop-tap" aria-hidden="true" />}
        </div>

        {answered ? (
          // The same success state as the practice card in the app: five stars, Correct!,
          // the English sentence with the expression highlighted, and a Next button that fills up.
          <div className="pop-result">
            <div className="pop-stars" aria-label="Five stars">
              {Array.from({ length: 5 }, (_, k) => (
                <span key={k} style={{ animationDelay: `${k * 0.07}s` }}>
                  ★
                </span>
              ))}
            </div>
            <p className="pop-verdict">Correct!</p>
            <p className="pop-said">
              {eb}
              <mark className="pop-target">{ep}</mark>
              {ea}
            </p>
            <span className="pop-next" style={{ animationDuration: `${DURATION.praise}ms` }}>
              Next <Icon name="arrow" size={15} />
            </span>
          </div>
        ) : (
          <div className="pop-answer">
            <span className={`pop-mic ${phase === 'listen' ? 'on' : ''}`}>
              <span className="ring" />
              <span className="ring r2" />
              <Icon name="mic" size={26} />
            </span>
            <div className="pop-voice">
              <div className={`waves ${phase === 'listen' ? 'on' : ''}`} aria-hidden="true">
                {Array.from({ length: 9 }, (_, k) => (
                  <span key={k} style={{ animationDelay: `${(k % 5) * 0.11}s` }} />
                ))}
              </div>
              {phase === 'listen' && words > 0 ? (
                <p className="pop-interim">“{firstWords(card.en, words)}”</p>
              ) : (
                <p className="pop-label">{phase === 'listen' ? 'Listening…' : 'Tap and speak'}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Story() {
  const { loop, scene, rep, phase, expression, words } = useStory()
  const step = { loop, scene, rep, phase }

  const done = scene === 'intro' ? 0 : scene === 'outro' ? REPS : rep + (phase === 'praise' || phase === 'advance' ? 1 : 0)
  const learnt = phase === 'learnt'
  const dueStop = scene === 'practice' ? rep : scene === 'outro' && !learnt ? REPS : -1

  let stage: ReactNode
  if (scene === 'intro') {
    const { title, said, better } = expression.intro
    stage = (
      <Meeting
        key={`intro-${loop}`}
        title={title}
        time="10:32"
        said={said}
        words={phase === 'talk' ? words : 0}
        speaking={phase === 'talk'}
        tone={phase === 'talk' ? 'none' : 'weak'}
        memoMood={phase === 'talk' ? 'listening' : 'thinking'}
        memoActive={phase !== 'talk'}
        card={
          (phase === 'suggest' || phase === 'added') && (
            <div className="meet-card">
              <p className="meet-card-head">
                <Icon name="bulb" size={15} /> Memo: a better way to say it
              </p>
              <p className="meet-card-text">
                <Phrase text={better} tone="said" />
              </p>
              {phase === 'added' && (
                <p className="meet-card-note">
                  <Icon name="plus" size={15} />
                  <span>
                    Added to your study plan: <strong>{expression.hint}</strong>
                  </span>
                </p>
              )}
            </div>
          )
        }
      />
    )
  } else if (scene === 'outro') {
    stage = (
      <Meeting
        key={`outro-${loop}`}
        title={expression.outro.title}
        time="14:05"
        said={expression.outro.said}
        words={phase === 'talk' ? words : 0}
        speaking={phase === 'talk'}
        tone={phase === 'talk' ? 'none' : 'said'}
        memoMood={phase === 'talk' ? 'listening' : 'celebrating'}
        memoActive={phase !== 'talk'}
        card={
          phase !== 'talk' && (
            <div className="meet-card good">
              <p className="meet-card-head">
                <Icon name="check" size={16} /> Well said!
              </p>
              <p className="meet-card-text">
                You used <strong>{expression.hint}</strong> on your own, in a real meeting.
              </p>
              {learnt && (
                <p className="meet-card-note learnt">
                  <Icon name="check" size={15} />
                  <span>
                    Marked as learnt: <strong>{expression.hint}</strong>
                  </span>
                </p>
              )}
            </div>
          )
        }
      />
    )
  } else {
    stage = <Practice key={`practice-${loop}`} step={step} expression={expression} words={words} />
  }

  const chapters: [Scene, string][] = [
    ['intro', 'In your meeting'],
    ['practice', 'Practice'],
    ['outro', 'Next meeting'],
  ]

  return (
    <div
      className="demo"
      role="img"
      aria-label={`How BetterSaid works: in a video call you say something clumsily, and Memo the elephant suggests a better way and adds “${expression.hint}” to your study plan. The expression then comes back for practice today and again on day 21, after day 3 and day 8, each time in a new sentence; a hint helps the first time and isn't needed later. Weeks later you use it on your own in a meeting; Memo says “Well said!” and marks it learnt.`}
    >
      <ol className="demo-chapters" aria-hidden="true">
        {chapters.map(([key, label], i) => (
          <li key={key} className={key === scene ? 'is-on' : ''}>
            <span>{i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      <div className="demo-stage">{stage}</div>

      <div className="demo-track" aria-hidden="true">
        <div className="track-line">
          <span style={{ width: `${STOPS[Math.min(done, REPS)].at}%` }} />
        </div>
        {STOPS.map((stop, i) => {
          const state = i === REPS && learnt ? 'learnt' : i < done ? 'done' : i === dueStop ? 'due' : 'future'
          return (
            <div key={stop.label} className={`track-stop ${state}`} style={{ left: `${stop.at}%` }}>
              <span className="track-dot">{state === 'learnt' && <Icon name="check" size={11} />}</span>
              <span className="track-label">{stop.label}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="landing">
      <header className="landing-top">
        <Link to="/" className="landing-brand" aria-label="BetterSaid">
          <Memo mood="welcoming" size={48} title="" />
          <span>BetterSaid</span>
        </Link>
      </header>

      <section className="landing-hero">
        <div className="landing-copy">
          <p className="landing-eyebrow">A study plan that actually listens to you</p>
          <h1>
            Turn words you know
            <br />
            into words you use.
          </h1>
          <p className="landing-sub">
            BetterSaid listens to your real meetings, spots where a sharper phrase would fit, and builds your study plan
            from your own speech.
          </p>
          <Link to="/start" className="landing-cta">
            Try it <Icon name="arrow" size={20} />
          </Link>
        </div>

        <div className="landing-art">
          <Story />
        </div>
      </section>
    </div>
  )
}
