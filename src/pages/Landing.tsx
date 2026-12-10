import { Link } from 'react-router-dom'
import Memo from '../Memo'
import { Icon } from '../icons'
import '../landing.css'

// The landing hero: the pitch on the left and, on the right, one still picture of what
// BetterSaid does (public/hero-call.webp). In a video call the learner says something clumsily
// (in red in the live caption); Memo, the elephant listening in, offers a better way to say it
// (in green) in a speech bubble and adds the expression to the study plan.

function HeroCall() {
  return (
    <img
      className="hero-call"
      src="/hero-call.webp"
      width={1402}
      height={1122}
      alt="A video call. You say: “I think we must do a decision about the provider this week”, and “do a decision” is marked in red. Memo the elephant, listening in the call, answers: better to say “I think we must make a decision about the provider this week”, with “make a decision” in green, and adds it to your study plan."
    />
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
