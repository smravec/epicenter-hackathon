import { Link } from 'react-router-dom'
import Memo from '../Memo'
import { Icon } from '../icons'
import '../landing.css'

// The landing hero: the pitch on the left and, on the right, one still picture of what
// BetterSaid does. In a video call the learner says something clumsily (in red in the live
// caption); Memo, the elephant listening in, offers a better way to say it (in green) in a
// speech bubble that breaks out of the call window, and adds the expression to the study list.

const SAID = { before: 'I think we must ', weak: 'do a decision', after: ' about the provider this week.' }
const BETTER = { before: 'I think we must ', good: 'make a decision', after: ' about the provider this week.' }

/** The learner on camera: a flat illustration of a woman at her desk, talking. */
function Speaker() {
  return (
    <svg className="call-photo" viewBox="-68 36 537 264" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="hc-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#efe6da" />
          <stop offset="1" stopColor="#ddd0c0" />
        </linearGradient>
        <linearGradient id="hc-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f8f84" />
          <stop offset="1" stopColor="#2e6f66" />
        </linearGradient>
      </defs>
      <rect x="-120" width="640" height="300" fill="url(#hc-wall)" />
      {/* window light and a shelf with a plant */}
      <rect x="286" y="34" width="86" height="118" rx="6" fill="#f8f3ea" />
      <rect x="286" y="34" width="86" height="118" rx="6" fill="none" stroke="#cbbca8" strokeWidth="5" />
      <line x1="329" y1="34" x2="329" y2="152" stroke="#cbbca8" strokeWidth="4" />
      <rect x="22" y="112" width="98" height="7" rx="3" fill="#b89d80" />
      <rect x="34" y="84" width="22" height="28" rx="3" fill="#7a8fc4" />
      <rect x="58" y="90" width="16" height="22" rx="3" fill="#d98a5f" />
      <path d="M96 112c-2-14 2-26 8-30 1 10-1 20-3 30zM100 112c4-12 12-20 20-20-4 9-10 16-16 20z" fill="#5c9a6c" />
      <rect x="90" y="100" width="20" height="12" rx="2" fill="#e6d3b8" />
      {/* hair, back */}
      <path d="M150 128c-6-52 22-86 54-86s58 30 54 82c-2 30 6 52 16 70-28 14-112 14-140 0 12-20 18-40 16-66z" fill="#3a2621" />
      {/* shoulders and top */}
      <path d="M96 300c4-52 42-80 104-80s100 28 104 80z" fill="url(#hc-top)" />
      <path d="M176 222c8 18 40 18 48 0l-6-6h-36z" fill="#e9b796" />
      {/* neck */}
      <path d="M184 176h32v44c-8 8-24 8-32 0z" fill="#e2a885" />
      {/* face */}
      <ellipse cx="200" cy="134" rx="40" ry="48" fill="#f0c3a2" />
      <ellipse cx="160" cy="138" rx="7" ry="11" fill="#e8b493" />
      <ellipse cx="240" cy="138" rx="7" ry="11" fill="#e8b493" />
      <circle cx="160" cy="152" r="3" fill="#f2c94c" />
      <circle cx="240" cy="152" r="3" fill="#f2c94c" />
      {/* fringe */}
      <path d="M160 120c2-34 24-50 48-48 22 2 36 20 34 44-14-2-30-12-38-26-6 16-24 26-44 30z" fill="#3a2621" />
      {/* brows, eyes, cheeks */}
      <path d="M174 122q9-5 17 0M209 122q9-5 17 0" stroke="#3a2621" strokeWidth="3" strokeLinecap="round" fill="none" />
      <ellipse cx="183" cy="135" rx="4" ry="5" fill="#2a1d1a" />
      <ellipse cx="217" cy="135" rx="4" ry="5" fill="#2a1d1a" />
      <ellipse cx="174" cy="152" rx="8" ry="5" fill="#ec9f8c" opacity="0.5" />
      <ellipse cx="226" cy="152" rx="8" ry="5" fill="#ec9f8c" opacity="0.5" />
      <path d="M197 140q3 8 6 0" stroke="#d48f72" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      {/* mouth, open mid-sentence */}
      <path d="M187 160q13 14 26 0q-13 4-26 0z" fill="#a8424a" />
      <path d="M190 161q10 3 20 0" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </svg>
  )
}

function HeroCall() {
  return (
    <figure
      className="hero-call"
      role="img"
      aria-label={`A video call. You say: “${SAID.before}${SAID.weak}${SAID.after}”, and “${SAID.weak}” is marked in red. Memo the elephant, listening in the call, answers: better to say “${BETTER.before}${BETTER.good}${BETTER.after}”, with “${BETTER.good}” in green, and adds it to your study list.`}
    >
      <div className="call" aria-hidden="true">
        <div className="call-top">
          <span className="call-rec" />
          <span className="call-title">Weekly product sync</span>
          <span className="call-time">10:32</span>
        </div>

        <div className="call-grid">
          <div className="call-tile main is-speaking">
            <Speaker />
            <span className="call-name">
              <Icon name="mic" size={11} /> You
            </span>
          </div>
          <div className="call-tile">
            <span className="call-avatar a1">M</span>
            <span className="call-name">Mark</span>
          </div>
          <div className="call-tile">
            <span className="call-avatar a2">L</span>
            <span className="call-name">Lena</span>
          </div>
          <div className="call-tile memo-tile">
            <Memo mood="listening" size={48} title="" />
            <span className="call-name">Memo · listening</span>
          </div>
        </div>

        <p className="call-caption">
          <b>You: </b>
          {SAID.before}
          <mark className="bad">{SAID.weak}</mark>
          {SAID.after}
        </p>

        <div className="call-bar">
          <span className="call-btn">
            <Icon name="mic" size={16} />
          </span>
          <span className="call-btn">
            <Icon name="video" size={16} />
          </span>
          <span className="call-btn hang">
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path d="M3 14.5c5-4.7 13-4.7 18 0l-2.4 2.4-3.1-1.6v-2.6a12 12 0 0 0-7 0v2.6l-3.1 1.6z" fill="currentColor" />
            </svg>
          </span>
        </div>
      </div>

      {/* Memo's answer breaks out of the call window */}
      <div className="memo-say" aria-hidden="true">
        <p className="memo-say-head">Better to say</p>
        <p className="memo-say-text">
          “{BETTER.before}
          <mark className="good">{BETTER.good}</mark>
          {BETTER.after}”
        </p>
        <p className="memo-say-note">
          <Icon name="check" size={15} />
          <span>
            Added to your study list: <strong>{BETTER.good}</strong>
          </span>
        </p>
      </div>
    </figure>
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
          <HeroCall />
        </div>
      </section>
    </div>
  )
}
