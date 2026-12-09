import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Memo, { type MemoMood } from '../Memo'
import { Icon } from '../icons'
import '../landing.css'

// The landing hero. One screen, no scrolling: the pitch on the left and, on the right,
// a looping demo of the practice pop-up. The expression to learn (and its translation)
// stays pinned while every repetition asks for a new sentence built around it.

type Card = { fi: string; en: string }
type Expression = { en: string; fi: string; cards: Card[] }
const EXPRESSIONS: Expression[] = [
  {
    en: 'My take is that',
    fi: 'Minun näkemykseni on, että',
    cards: [
      { fi: '{Minun näkemykseni on, että} meidän pitäisi lykätä julkaisua viikolla.', en: '{My take is that} we should push the release back by a week.' },
      { fi: '{Minun näkemykseni on, että} KYC-tarkistus on edelleen suurin riski.', en: '{My take is that} the KYC check is still the biggest risk.' },
      { fi: '{Minun näkemykseni on, että} tukitiimi tarvitsee lisää koulutusta.', en: '{My take is that} the support team needs more training.' },
      { fi: '{Minun näkemykseni on, että} meidän pitäisi palkata toinen kehittäjä.', en: '{My take is that} we should hire another developer.' },
    ],
  },
  {
    en: 'a top priority',
    fi: 'ensisijainen prioriteetti',
    cards: [
      { fi: 'Korttimaksut ovat {ensisijainen prioriteetti} tällä kvartaalilla.', en: 'Card payments are {a top priority} this quarter.' },
      { fi: 'Konversion parantaminen on meille {ensisijainen prioriteetti}.', en: 'Improving conversion is {a top priority} for us.' },
      { fi: 'Ohjeartikkelien päivittäminen on {ensisijainen prioriteetti} ennen julkaisua.', en: 'Updating the help articles is {a top priority} before the release.' },
      { fi: 'Asiakastuki on {ensisijainen prioriteetti} tänä vuonna.', en: 'Customer support is {a top priority} this year.' },
    ],
  },
]

const REPS = 4
// When the expression comes back. The gaps grow because each repetition makes it fade more slowly.
const STOPS = [
  { at: 0, label: 'Today' },
  { at: 14, label: 'Day 3' },
  { at: 36, label: 'Day 8' },
  { at: 68, label: 'Day 21' },
  { at: 100, label: 'Learnt' },
]

type Phase = 'prompt' | 'listen' | 'praise' | 'advance' | 'learnt'
const DURATION: Record<Exclude<Phase, 'listen'>, number> = { prompt: 1700, praise: 1900, advance: 550, learnt: 4200 }
const WORD_MS = 230

const split = (text: string) => {
  const m = text.match(/^(.*)\{([^}]+)\}(.*)$/)
  return m ? [m[1], m[2], m[3]] : [text, '', '']
}
const plain = (text: string) => text.replace(/[{}]/g, '')

function useLoop() {
  const [step, setStep] = useState({ loop: 0, rep: 0, phase: 'prompt' as Phase })
  const [words, setWords] = useState(0)
  const expression = EXPRESSIONS[step.loop % EXPRESSIONS.length]
  const card = expression.cards[step.rep]
  const total = plain(card.en).split(' ').length

  useEffect(() => {
    const { phase } = step
    if (phase === 'listen') {
      // The voice comes in a word at a time, the way speech recognition shows it.
      const t =
        words < total
          ? setTimeout(() => setWords((n) => n + 1), WORD_MS)
          : setTimeout(() => setStep((s) => ({ ...s, phase: 'praise' })), 500)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => {
      setWords(0)
      setStep((s) => {
        if (s.phase === 'prompt') return { ...s, phase: 'listen' }
        if (s.phase === 'praise') return { ...s, phase: 'advance' }
        if (s.phase === 'advance') return s.rep + 1 < REPS ? { ...s, rep: s.rep + 1, phase: 'prompt' } : { ...s, phase: 'learnt' }
        return { loop: s.loop + 1, rep: 0, phase: 'prompt' }
      })
    }, DURATION[phase])
    return () => clearTimeout(t)
  }, [step, words, total])

  return { ...step, expression, card, words }
}

function RepetitionDemo() {
  const { loop, rep, phase, expression, card, words } = useLoop()
  const learnt = phase === 'learnt'
  const answered = phase === 'praise' || phase === 'advance'
  const done = learnt ? REPS : rep + (answered ? 1 : 0)

  const [mood, line]: [MemoMood, string] = learnt
    ? ['celebrating', 'It’s yours now!']
    : phase === 'listen'
      ? ['listening', 'I’m listening…']
      : answered
        ? ['encouraging', rep + 1 < REPS ? `Well said! See you on ${STOPS[rep + 1].label.toLowerCase()}.` : 'Well said!']
        : ['practising', 'Say it in English. Take your time.']

  const [nb, np, na] = split(card.fi)
  const [eb, ep, ea] = split(card.en)

  return (
    <div
      className="demo"
      role="img"
      aria-label={`How Memo works: you learn one expression, “${expression.en}”. Each repetition gives you a new sentence in your mother tongue to say in English with it: today, on day 3, day 8 and day 21, until the expression is yours.`}
    >
      <div className="demo-pin" key={`pin-${loop}`}>
        <span className="demo-label">Expression to learn</span>
        <p className="demo-pair">
          <strong>{expression.en}</strong>
          <span className="demo-eq" aria-hidden="true">
            =
          </span>
          <span lang="fi">{expression.fi}</span>
        </p>
      </div>

      <div className="demo-pop">
        <div className="pop-head">
          <div className="pop-progress">
            <span style={{ width: `${(done / REPS) * 100}%` }} />
          </div>
          <span className="pop-count">{learnt ? 'Done' : `${rep + 1} / ${REPS}`}</span>
        </div>

        <div className="pop-coach">
          <Memo mood={mood} size={58} title="" />
          <p className="coach-line" key={line}>
            {line}
          </p>
        </div>

        {learnt ? (
          <div className="pop-learnt" key={`learnt-${loop}`}>
            <p className="demo-label">One expression, {REPS} sentences</p>
            <ul>
              {expression.cards.map((c, i) => {
                const [b, p, a] = split(c.en)
                return (
                  <li key={i} style={{ animationDelay: `${i * 120}ms` }}>
                    <Icon name="check" size={14} />
                    <span>
                      {b}
                      <mark className="said">{p}</mark>
                      {a}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        ) : (
          <div className={`pop-card ${phase === 'advance' ? 'is-leaving' : ''}`} key={`${loop}-${rep}`}>
            <p className="pop-eyebrow">Finnish → English</p>
            <p className="pop-native" lang="fi">
              {nb}
              <u>{np}</u>
              {na}
            </p>

            {answered ? (
              <div className="pop-result">
                <p className="pop-verdict">
                  <Icon name="check" size={18} /> Well said!
                </p>
                <p className="pop-said">
                  {eb}
                  <strong className="target">{ep}</strong>
                  {ea}
                </p>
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
                    <p className="pop-interim">“{plain(card.en).split(' ').slice(0, words).join(' ')}”</p>
                  ) : (
                    <p className="pop-label">{phase === 'listen' ? 'Listening…' : 'Tap and speak'}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="demo-track" aria-hidden="true">
        <div className="track-line">
          <span style={{ width: `${STOPS[Math.min(done, REPS)].at}%` }} />
        </div>
        {STOPS.map((stop, i) => {
          const state = i === REPS ? (learnt ? 'learnt' : 'future') : i < done ? 'done' : i === rep && !learnt ? 'due' : 'future'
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
        <Link to="/" className="landing-brand" aria-label="Memo">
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
            in a new sentence just before you'd forget it, until it comes out on its own.
          </p>
          <Link to="/home" className="landing-cta">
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
