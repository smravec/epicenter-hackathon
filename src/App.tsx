import { HashRouter, Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { StoreProvider, useNow, useStore } from './store'
import Home from './pages/Home'
import Calls from './pages/Calls'
import Study from './pages/Study'
import Learnt from './pages/Learnt'
import Settings from './pages/Settings'
import Landing from './pages/Landing'
import Onboarding from './pages/Onboarding'
import Integrations from './pages/Integrations'
import { PracticeProvider, usePractice } from './practice'
import { AnalysisProvider } from './analysis'
import { PracticeSentences } from './practiceSentences'
import { planSession } from './lib/session'
import Memo from './Memo'
import { Icon, type IconName } from './icons'

function useDue() {
  const { state } = useStore()
  const now = useNow()
  const plan = planSession(state.phrases, now, state.settings)
  return Math.min(state.settings.perSession, plan.due.length)
}

function Sidebar() {
  const { state, dispatch } = useStore()
  const count = (s: string) => state.phrases.filter((p) => p.status === s).length

  const nav: [string, string, IconName, number | null][] = [
    ['/home', 'Home', 'home', null],
    ['/vocabulary', 'Vocabulary', 'layers', count('active') + count('new') || null],
    ['/meetings', 'Meetings', 'video', state.transcripts.length || null],
    ['/progress', 'Progress', 'chart', count('learnt') || null],
  ]
  const link = ([to, label, icon, n]: (typeof nav)[number]) => (
    <NavLink key={to} to={to} end={to === '/home'}>
      <Icon name={icon} size={22} />
      <span className="grow">{label}</span>
      {n !== null && <span className="count">{n}</span>}
    </NavLink>
  )

  return (
    <aside className="sidebar">
      <Link to="/home" className="brand" aria-label="BetterSaid: home">
        <Memo mood="welcoming" size={64} title="" />
        <span className="brand-name">BetterSaid</span>
      </Link>
      <nav aria-label="Main">
        {nav.map(link)}
        <NavLink to="/integrations">
          <Icon name="plug" size={22} />
          <span className="grow nav-long">Integrations</span>
          <span className="grow nav-short">Apps</span>
          {(state.connections?.length ?? 0) > 0 && <span className="count">{state.connections!.length}</span>}
        </NavLink>
        <NavLink to="/settings">
          <Icon name="settings" size={22} />
          <span className="grow">Settings</span>
          {state.settings.paused && <span className="count">paused</span>}
        </NavLink>
      </nav>
      <div className="learner">
        {state.learner && (
          <NavLink to="/settings" className="tracking" title="Change in Settings">
            Tracking <strong>{state.learner}</strong>
          </NavLink>
        )}
        <button
          className="link"
          onClick={() => {
            if (confirm('Clear all meetings and expressions and start again from fresh sample data?')) dispatch({ type: 'reset' })
          }}
        >
          Reset demo data
        </button>
      </div>
      <div className="hills" aria-hidden="true" />
    </aside>
  )
}

// Each page's title sits in the top bar, level with Start session and the avatar.
const TITLES: Record<string, string> = {
  '/vocabulary': 'Vocabulary',
  '/meetings': 'Meetings',
  '/progress': 'Progress',
  '/integrations': 'Integrations',
  '/settings': 'Settings',
}

function TopBar() {
  const { state } = useStore()
  const title = TITLES[useLocation().pathname]
  const { open } = usePractice()
  const due = useDue()
  const canPractise = state.phrases.some((p) => p.status === 'new' || p.status === 'active')
  const initials = state.learner
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')
  return (
    <header className="topbar">
      {title ? <h1 className="topbar-title">{title}</h1> : <span aria-hidden="true" />}
      <div className="topbar-actions">
        <button className="topbar-start" onClick={open} disabled={!canPractise} title={canPractise ? 'Practise the expressions that are due, then a few new ones' : 'Nothing to practise yet: add a meeting first'}>
          <Icon name="mic" size={18} /> <span className="topbar-start-label">Start session</span><span className="topbar-start-short">Practise</span>
          {due > 0 && (
            <span className="topbar-due" aria-label={`${due} due`}>
              {due}
            </span>
          )}
        </button>
        <Link to="/settings" className="avatar" title={state.learner ? `Tracking ${state.learner} · Settings` : 'Settings'} aria-label="Settings">
          {initials || <Icon name="settings" size={18} />}
        </Link>
      </div>
    </header>
  )
}

function AppShell() {
  return (
    <PracticeProvider>
      <div className="layout">
        <Sidebar />
        <main>
          <TopBar />
          <Routes>
            <Route path="/home" element={<Home />} />
            <Route path="/vocabulary" element={<Study />} />
            <Route path="/meetings" element={<Calls />} />
            <Route path="/progress" element={<Learnt />} />
            <Route path="/integrations" element={<Integrations />} />
            <Route path="/settings" element={<Settings />} />
            {/* Old links */}
            <Route path="/calls" element={<Navigate to="/meetings" replace />} />
            <Route path="/study" element={<Navigate to="/vocabulary" replace />} />
            <Route path="/learnt" element={<Navigate to="/progress" replace />} />
            <Route path="/review" element={<Navigate to="/vocabulary" replace />} />
            <Route path="/backlog" element={<Navigate to="/vocabulary" replace />} />
            <Route path="/studying" element={<Navigate to="/vocabulary" replace />} />
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
        </main>
      </div>
    </PracticeProvider>
  )
}

export default function App() {
  return (
    <StoreProvider>
      {/* Claude reads consented meetings for phrases when the server has an Anthropic key; without one the rule-based finder stays. */}
      <AnalysisProvider>
      <PracticeSentences />
      <HashRouter>
        <Routes>
          {/* The main address opens the landing page, outside the app shell; Try it opens the dashboard at /home. */}
          <Route path="/" element={<Landing />} />
          {/* Try it opens the questionnaire; finishing it opens the dashboard. */}
          <Route path="/start" element={<Onboarding />} />
          <Route path="/welcome" element={<Navigate to="/" replace />} />
          <Route path="/*" element={<AppShell />} />
        </Routes>
      </HashRouter>
      </AnalysisProvider>
    </StoreProvider>
  )
}
