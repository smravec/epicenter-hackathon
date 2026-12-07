import { HashRouter, Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { StoreProvider, useNow, useStore } from './store'
import Home from './pages/Home'
import Practice from './pages/Practice'
import Vocabulary from './pages/Vocabulary'
import Meetings from './pages/Meetings'
import Progress from './pages/Progress'
import Settings from './pages/Settings'
import { PracticeProvider } from './practice'
import { AnalysisProvider } from './analysis'
import { planSession } from './lib/session'
import { byStage, initials } from './lib/journey'
import { Icon, type IconName } from './icons'
import { MemoMark } from './memo'

function Sidebar() {
  const { state } = useStore()
  const now = useNow()
  const plan = planSession(state.phrases, now, state.settings)
  const stages = byStage(state.phrases)

  const nav: [string, string, IconName, number | null][] = [
    ['/', 'Home', 'home', null],
    ['/practice', 'Practice', 'mic', plan.due.length || null],
    ['/vocabulary', 'Vocabulary', 'layers', stages.discoveries.length || null],
    ['/meetings', 'Meetings', 'video', null],
    ['/progress', 'Progress', 'chart', null],
    ['/settings', 'Settings', 'settings', null],
  ]

  return (
    <aside className="sidebar">
      <Link to="/" className="brand" aria-label="Speak It, Keep It: home">
        <MemoMark size={52} />
        <span>
          Speak It,
          <br />
          Keep It
        </span>
      </Link>
      <nav aria-label="Main">
        {nav.map(([to, label, icon, badge]) => (
          <NavLink key={to} to={to} end={to === '/'}>
            <Icon name={icon} size={22} />
            <span className="label">{label}</span>
            {badge !== null && (
              <span className="badge" key={badge} aria-label={`${badge} waiting`}>
                {badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
      <svg className="hills" viewBox="0 0 220 160" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 70 C40 20 80 10 120 60 C150 95 180 90 220 70 V160 H0Z" fill="#2A3A66" />
        <path d="M0 110 C50 80 100 85 140 110 C170 128 200 120 220 112 V160 H0Z" fill="#33437A" />
      </svg>
    </aside>
  )
}

function Topbar() {
  const { state, dispatch, speakers } = useStore()
  const now = useNow()
  const due = planSession(state.phrases, now, state.settings).due.length
  return (
    <header className="topbar">
      <Link to="/" className="mobile-brand" aria-label="Home">
        <MemoMark size={34} />
      </Link>
      <p className="tagline">Find your words. Make them yours.</p>
      <div className="topbar-right">
        <Link to="/practice" className="icon-btn bell" aria-label={due ? `${due} expressions due for repetition` : 'Practice: nothing due'} title={due ? `${due} due for repetition` : 'Nothing due right now'}>
          <Icon name="bell" size={22} />
          {due > 0 && <span className="dot" />}
        </Link>
        <label className="learner" title="Whose speech is analysed in your meetings">
          <span className="avatar" aria-hidden="true">
            {initials(state.learner)}
          </span>
          <span className="sr-only">Learner</span>
          <select value={state.learner} disabled={!speakers.length} onChange={(e) => dispatch({ type: 'setLearner', learner: e.target.value })}>
            {!speakers.length && <option value="">Add a meeting first</option>}
            {speakers.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
    </header>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <AnalysisProvider>
        <HashRouter>
          <PracticeProvider>
            <div className="app">
              <Sidebar />
              <div className="main-col">
                <Topbar />
                <main className="content">
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/practice" element={<Practice />} />
                    <Route path="/vocabulary" element={<Vocabulary />} />
                    <Route path="/meetings" element={<Meetings />} />
                    <Route path="/progress" element={<Progress />} />
                    <Route path="/settings" element={<Settings />} />
                    {/* Old links */}
                    <Route path="/calls" element={<Navigate to="/meetings" replace />} />
                    <Route path="/study" element={<Navigate to="/practice" replace />} />
                    <Route path="/learnt" element={<Navigate to="/progress" replace />} />
                    <Route path="/review" element={<Navigate to="/vocabulary" replace />} />
                    <Route path="/backlog" element={<Navigate to="/vocabulary?tab=backlog" replace />} />
                    <Route path="/studying" element={<Navigate to="/practice" replace />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </main>
              </div>
            </div>
          </PracticeProvider>
        </HashRouter>
      </AnalysisProvider>
    </StoreProvider>
  )
}
