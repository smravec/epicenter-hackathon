import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Memo, { type MemoMood } from '../Memo'
import { Icon } from '../icons'
import '../landing.css'

// The landing hero. One screen, no scrolling: the pitch on the left and, on the right,
// a looping demo of how Memo brings one expression back at growing intervals until it sticks.

type Card = { fi: string; en: string }
const PHRASES: { phrase: string; cards: Card[] }[] = [
  {
    phrase: 'My take is that',
    cards: [
      { fi: '{Minun näkemykseni on, että} meidän pitäisi lykätä julkaisua viikolla.', en: '{My take is that} we should push the release back by a week.' },
      { fi: '{Minun näkemykseni on, että} KYC-tarkistus on edelleen suurin riski.', en: '{My take is that} the KYC check is still the biggest risk.' },
      { fi: '{Minun näkemykseni on, että} tukitiimi tarvitsee lisää koulutusta.', en: '{My take is that} the support team needs more training.' },
    ],
  },
  {
    phrase: 'a top priority',
    cards: [
      { fi: 'Korttimaksut ovat {ensisijainen prioriteetti} tällä kvartaalilla.', en: 'Card payments are {a top priority} this quarter.' },
      { fi: 'Konversion parantaminen on meille {ensisijainen prioriteetti}.', en: 'Improving conversion is {a top priority} for us.' },
      { fi: 'Ohjeartikkelien päivittäminen on {ensisijainen prioriteetti} ennen julkaisua.', en: 'Updating the help articles is {a top priority} before the release.' },
    ],
  },
]

const REPS = 4
const STOPS = [
  { x: 28, label: 'Today' },
  { x: 98, label: 'Day 3' },
  { x: 182, label: 'Day 8' },
  { x: 298, label: 'Day 21' },
  { x: 430, label: 'Learnt' },
]
// How fast the memory fades after each repetition: every repetition makes the fade slower.
const FADE = [50, 115, 260, 1400]
const TOP = 22
const BOTTOM = 122

function decay(i: number) {
  const x0 = STOPS[i].x
  const x1 = STOPS[i + 1].x
  const pts: string[] = []
  for (let x = x0; x <= x1; x += 4) pts.push(`${x},${(TOP + (BOTTOM - TOP) * (1 - Math.exp(-(x - x0) / FADE[i]))).toFixed(1)}`)
  const end = TOP + (BOTTOM - TOP) * (1 - Math.exp(-(x1 - x0) / FADE[i]))
  pts.push(`${x1},${end.toFixed(1)}`)
  return { d: `M${pts.join(' L')}`, end }
}
const SEGMENTS = STOPS.slice(0, -1).map((_, i) => decay(i))

type Phase = 'prompt' | 'listen' | 'answer' | 'praise' | 'advance' | 'learnt'
const DURATION: Record<Phase, number> = { prompt: 1500, listen: 1500, answer: 0, praise: 1300, advance: 700, learnt: 3200 }
const TYPE_MS = 26

function Braced({ text, className }: { text: string; className: string }) {
  return (
    <>
      {text.split(/(\{[^}]+\})/).map((part, i) =>
        part.startsWith('{') ? (
          <mark key={i} className={className}>
            {part.slice(1, -1)}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  )
}

// Types the English answer out, keeping the highlight on the expression as it appears.
function Typed({ text, count }: { text: string; count: number }) {
  let left = count
  return (
    <>
      {text.split(/(\{[^}]+\})/).map((part, i) => {
        const raw = part.startsWith('{') ? part.slice(1, -1) : part
        const shown = raw.slice(0, Math.max(0, left))
        left -= raw.length
        if (!shown) return null
        return part.startsWith('{') ? (
          <mark key={i} className="said">
            {shown}
          </mark>
        ) : (
          <span key={i}>{shown}</span>
        )
      })}
    </>
  )
}

function useLoop() {
  const [step, setStep] = useState({ loop: 0, rep: 0, phase: 'prompt' as Phase })
  const [typed, setTyped] = useState(0)
  const set = PHRASES[step.loop % PHRASES.length]
  const card = set.cards[step.rep % set.cards.length]
  const answerLength = card.en.replace(/[{}]/g, '').length

  useEffect(() => {
    const { phase } = step
    if (phase === 'answer') {
      if (typed < answerLength) {
        const t = setTimeout(() => setTyped((n) => n + 1), TYPE_MS)
        return () => clearTimeout(t)
      }
      const t = setTimeout(() => setStep((s) => ({ ...s, phase: 'praise' })), 350)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => {
      setTyped(0)
      setStep((s) => {
        if (s.phase === 'prompt') return { ...s, phase: 'listen' }
        if (s.phase === 'listen') return { ...s, phase: 'answer' }
        if (s.phase === 'praise') return { ...s, phase: 'advance' }
        if (s.phase === 'advance') return s.rep + 1 < REPS ? { ...s, rep: s.rep + 1, phase: 'prompt' } : { ...s, phase: 'learnt' }
        return { loop: s.loop + 1, rep: 0, phase: 'prompt' }
      })
    }, DURATION[phase])
    return () => clearTimeout(t)
  }, [step, typed, answerLength])

  return { ...step, set, card, typed }
}

function RepetitionDemo() {
  const { loop, rep, phase, set, card, typed } = useLoop()
  const learnt = phase === 'learnt'
  // Repetitions already said: the curve after each of them is drawn.
  const done = learnt ? REPS : rep + (phase === 'praise' || phase === 'advance' ? 1 : 0)
  const mood: MemoMood = learnt ? 'celebrating' : phase === 'listen' || phase === 'answer' ? 'listening' : phase === 'praise' ? 'encouraging' : 'welcoming'

  return (
    <div
      className="demo"
      role="img"
      aria-label="How Memo works: an expression from your meeting comes back for practice today, then on day 3, day 8 and day 21. Each time you say it in English, the memory fades more slowly, until the expression is learnt."
    >
      <div className="demo-memo">
        <Memo mood={mood} size={92} title="" />
      </div>

      <div className="demo-head">
        <span className="demo-phrase">{set.phrase}</span>
        <span className={`demo-rep ${learnt ? 'is-learnt' : ''}`}>
          {learnt ? (
            <>
              <Icon name="check" size={14} /> Learnt
            </>
          ) : (
            `Repetition ${rep + 1} of ${REPS}`
          )}
        </span>
      </div>

      <div className="demo-stage">
        {learnt ? (
          <div className="demo-card demo-learnt" key={`learnt-${loop}`}>
            <p className="demo-big">It's yours now.</p>
            <p className="demo-note">
              <mark className="said">{set.phrase}</mark> moves to your progress. Next expression coming up.
            </p>
          </div>
        ) : (
          <div className={`demo-card ${phase === 'advance' ? 'is-leaving' : ''}`} key={`${loop}-${rep}`}>
            <p className="demo-label">Say it in English</p>
            <p className="demo-native">
              <Braced text={card.fi} className="cue" />
            </p>
            <div className="demo-answer">
              <span className={`demo-mic ${phase === 'listen' || phase === 'answer' ? 'is-on' : ''}`}>
                <Icon name="mic" size={18} />
              </span>
              {phase === 'prompt' && <span className="demo-hint">Tap and speak…</span>}
              {phase === 'listen' && (
                <span className="demo-wave" aria-hidden="true">
                  {Array.from({ length: 14 }, (_, i) => (
                    <i key={i} style={{ animationDelay: `${(i % 5) * 90}ms` }} />
                  ))}
                </span>
              )}
              {(phase === 'answer' || phase === 'praise' || phase === 'advance') && (
                <span className="demo-said">
                  <Typed text={card.en} count={phase === 'answer' ? typed : Infinity} />
                </span>
              )}
            </div>
            {(phase === 'praise' || phase === 'advance') && (
              <p className="demo-praise">
                <Icon name="check" size={16} /> Well said!
                {rep + 1 < REPS && <span> See you on {STOPS[rep + 1].label.toLowerCase()}.</span>}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="demo-curve">
        <p className="demo-label">Memory</p>
        <svg viewBox="0 0 460 156" aria-hidden="true">
          <line x1="14" x2="446" y1={BOTTOM} y2={BOTTOM} className="axis" />
          {SEGMENTS.slice(0, done).map((s, i) => (
            <g key={`${loop}-${i}`}>
              <path d={`${s.d} L${STOPS[i + 1].x},${BOTTOM} L${STOPS[i].x},${BOTTOM} Z`} className="area" />
              <path d={s.d} className="line" pathLength={1} />
              {i + 1 < REPS && <line x1={STOPS[i + 1].x} x2={STOPS[i + 1].x} y1={s.end} y2={TOP} className="boost" />}
            </g>
          ))}
          {STOPS.map((stop, i) => {
            const state =
              i === REPS ? (learnt ? 'learnt' : 'future') : i < done ? 'done' : i === rep && !learnt ? 'due' : 'future'
            return (
              <g key={stop.label} className={`stop ${state}`}>
                {state === 'due' && <circle cx={stop.x} cy={TOP} r="9" className="halo" />}
                <circle cx={stop.x} cy={TOP} r={i === REPS ? 8 : 6} className="dot" />
                {state === 'learnt' && <path d={`M${stop.x - 4},${TOP} l3,3 l5,-6`} className="tick" />}
                <text x={stop.x} y={148} textAnchor={i === REPS ? 'end' : i === 0 ? 'start' : 'middle'} dx={i === REPS ? 8 : i === 0 ? -8 : 0}>
                  {stop.label}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="landing">
      <header className="landing-top">
        <Link to="/welcome" className="landing-brand" aria-label="Memo">
          <Memo mood="welcoming" size={48} title="" />
          <span>Memo</span>
        </Link>
      </header>

      <section className="landing-hero">
        <div className="landing-copy">
          <p className="landing-eyebrow">English for the meetings you already have</p>
          <h1>
            Find your words.
            <br />
            Make them yours.
          </h1>
          <p className="landing-sub">
            Memo reads your call transcripts, finds the phrases that would make you sound sharper, and brings each one back
            just before you'd forget it, until it comes out on its own.
          </p>
          <Link to="/" className="landing-cta">
            Try it <Icon name="arrow" size={20} />
          </Link>
        </div>

        <div className="landing-art">
          <RepetitionDemo />
        </div>
      </section>
    </div>
  )
}
