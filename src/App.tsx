import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { StoreProvider, useNow, useStore } from './store'
import Calls from './pages/Calls'
import Review from './pages/Review'
import Backlog from './pages/Backlog'
import Studying from './pages/Studying'
import Learnt from './pages/Learnt'
import Settings from './pages/Settings'

function Sidebar() {
  const { state, dispatch, speakers } = useStore()
  const now = useNow()
  const count = (s: string) => state.phrases.filter((p) => p.status === s).length
  const due = Math.min(state.settings.perSession, state.phrases.filter((p) => p.status === 'active' && (p.nextDue ?? 0) <= now).length)

  const nav: [string, string, number | string, boolean?][] = [
    ['/calls', 'Calls', state.transcripts.length],
    ['/review', 'To review', count('suggested'), count('suggested') > 0],
    ['/backlog', 'Backlog', count('backlog')],
    ['/studying', 'Studying', due ? `${due} due` : count('active'), due > 0],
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
          <span className="count">{state.settings.time}</span>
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
      <HashRouter>
        <div className="layout">
          <Sidebar />
          <main>
            <Routes>
              <Route path="/calls" element={<Calls />} />
              <Route path="/review" element={<Review />} />
              <Route path="/backlog" element={<Backlog />} />
              <Route path="/studying" element={<Studying />} />
              <Route path="/learnt" element={<Learnt />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/calls" replace />} />
            </Routes>
          </main>
        </div>
      </HashRouter>
    </StoreProvider>
  )
}
