import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { StoreProvider, useNow, useStore } from './store'
import Calls from './pages/Calls'
import Study from './pages/Study'
import Learnt from './pages/Learnt'
import Settings from './pages/Settings'
import { PracticeProvider, usePractice } from './practice'
import { AnalysisProvider } from './analysis'
import { planSession } from './lib/session'

function Sidebar() {
  const { state, dispatch, speakers } = useStore()
  const { open } = usePractice()
  const now = useNow()
  const count = (s: string) => state.phrases.filter((p) => p.status === s).length
  const plan = planSession(state.phrases, now, state.settings)
  const due = Math.min(state.settings.perSession, plan.due.length)

  const nav: [string, string, number | string, boolean?][] = [
    ['/calls', 'Calls', state.transcripts.length],
    ['/study', 'Study list', due ? `${due} due` : count('active') + count('new'), due > 0],
    ['/learnt', 'Learnt', count('learnt')],
  ]

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="logo">↺</span>
        <div>
          <strong>Callback</strong>
          <div className="muted small">phrases from your calls</div>
        </div>
      </div>
      <button className="practice-btn" onClick={open} disabled={!state.phrases.some((p) => p.status === 'active' || p.status === 'new')}>
        Practice now{due > 0 && <span className="count hot">{due}</span>}
      </button>
      <nav>
        {nav.map(([to, label, n, hot]) => (
          <NavLink key={to} to={to}>
            <span>{label}</span>
            <span className={hot ? 'count hot' : 'count'}>{n}</span>
          </NavLink>
        ))}
      </nav>
      <nav className="secondary">
        <NavLink to="/settings">
          <span>Settings</span>
          <span className="count">{state.settings.paused ? 'paused' : state.settings.time}</span>
        </NavLink>
      </nav>
      <div className="learner">
        <label className="muted small" htmlFor="learner">
          Learner
        </label>
        <select id="learner" value={state.learner} disabled={!speakers.length} onChange={(e) => dispatch({ type: 'setLearner', learner: e.target.value })}>
          {!speakers.length && <option value="">Upload a call first</option>}
          {speakers.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button
          className="link muted small"
          onClick={() => {
            if (confirm('Clear all calls and phrases?')) dispatch({ type: 'reset' })
          }}
        >
          Reset demo data
        </button>
      </div>
    </aside>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <AnalysisProvider>
      <HashRouter>
        <PracticeProvider>
        <div className="layout">
          <Sidebar />
          <main>
            <Routes>
              <Route path="/calls" element={<Calls />} />
              <Route path="/study" element={<Study />} />
              {/* Old links from before the study list */}
              <Route path="/review" element={<Navigate to="/study" replace />} />
              <Route path="/backlog" element={<Navigate to="/study" replace />} />
              <Route path="/studying" element={<Navigate to="/study" replace />} />
              <Route path="/learnt" element={<Learnt />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/calls" replace />} />
            </Routes>
          </main>
        </div>
        </PracticeProvider>
      </HashRouter>
      </AnalysisProvider>
    </StoreProvider>
  )
}
