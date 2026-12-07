import { useEffect, useState } from 'react'
import { BrowserRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { ToastProvider } from './context/Toasts'
import { DataProvider, useData } from './context/Data'
import RemindersEngine from './components/RemindersEngine'
import QuickSwitcher from './components/QuickSwitcher'
import Auth from './pages/Auth'
import Notes from './pages/Notes'
import Workflow from './pages/Workflow'
import Reminders from './pages/Reminders'

function Shell({ onLogout }) {
  const { tasks } = useData()
  const [switcher, setSwitcher] = useState(false)
  const username = localStorage.getItem('username')

  // Ctrl/Cmd + P or K opens the quick switcher
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && ['p', 'k'].includes(e.key.toLowerCase())) { e.preventDefault(); setSwitcher((s) => !s) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const attention = tasks.filter((t) => !t.done && t.remind_at && t.reminder_fired).length

  return (
    <div className="shell">
      <nav className="topnav">
        <span className="brand">My-Manager</span>
        <NavLink to="/notes">Notes</NavLink>
        <NavLink to="/workflow">Workflow</NavLink>
        <NavLink to="/reminders">Reminders{attention > 0 && <b className="badge">{attention}</b>}</NavLink>
        <button className="link" onClick={() => setSwitcher(true)} title="Quick switcher (Ctrl+P)">Find</button>
        <span className="user">{username}</span>
        <button className="btn" onClick={onLogout}>Logout</button>
      </nav>
      <main className="main">
        <Routes>
          <Route path="/notes/:id?" element={<Notes />} />
          <Route path="/workflow" element={<Workflow />} />
          <Route path="/reminders" element={<Reminders />} />
          <Route path="*" element={<Navigate to="/notes" replace />} />
        </Routes>
      </main>
      <RemindersEngine />
      {switcher && <QuickSwitcher onClose={() => setSwitcher(false)} />}
    </div>
  )
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'))

  function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    setToken(null)
  }

  return (
    <ToastProvider>
      <BrowserRouter>
        {token ? (
          <DataProvider>
            <Routes>
              <Route path="/login" element={<Navigate to="/notes" replace />} />
              <Route path="/register" element={<Navigate to="/notes" replace />} />
              <Route path="/*" element={<Shell onLogout={logout} />} />
            </Routes>
          </DataProvider>
        ) : (
          <Routes>
            <Route path="/login" element={<Auth mode="login" setToken={setToken} />} />
            <Route path="/register" element={<Auth mode="register" setToken={setToken} />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        )}
      </BrowserRouter>
    </ToastProvider>
  )
}
