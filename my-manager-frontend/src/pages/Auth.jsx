import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import * as api from '../services/api'

export default function Auth({ mode, setToken }) {
  const isLogin = mode === 'login'
  const nav = useNavigate()
  const [f, setF] = useState({ username: '', email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      const { data } = await (isLogin ? api.login({ email: f.email, password: f.password }) : api.register(f))
      localStorage.setItem('token', data.token)
      localStorage.setItem('username', data.username)
      setToken(data.token)
      nav('/notes')
    } catch (e2) {
      setErr(api.errorMessage(e2))
    } finally { setBusy(false) }
  }

  return (
    <div className="auth">
      <form className="auth-card" onSubmit={submit}>
        
        <h1>{isLogin ? 'Welcome back' : 'Create your workspace'}</h1>
        <p className="faint">Notes, workflows and reminders in one place.</p>
        {!isLogin && <label>Username<input value={f.username} onChange={set('username')} autoComplete="username" required /></label>}
        <label>Email<input type="email" value={f.email} onChange={set('email')} autoComplete="email" required /></label>
        <label>Password<input type="password" value={f.password} onChange={set('password')} autoComplete={isLogin ? 'current-password' : 'new-password'} minLength={isLogin ? undefined : 8} required />
          {!isLogin && <small className="faint">At least 8 characters</small>}</label>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn primary wide" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Log in' : 'Sign up'}</button>
        <p className="faint small center-text">
          {isLogin ? <>New here? <Link to="/register">Create an account</Link></> : <>Already have an account? <Link to="/login">Log in</Link></>}
        </p>
        {isLogin && <p className="faint small center-text">The server may take ~30s to wake up on the free tier.</p>}
      </form>
    </div>
  )
}
