import { useState } from 'react'
import { supabase } from '../supabaseClient'

export default function Auth() {
  const [mode, setMode] = useState('login') // 'login' | 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [info, setInfo] = useState('')

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    setLoading(false)
  }

  async function handleSignup(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    setLoading(true)

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    })

    if (signUpError) {
      setError(signUpError.message)
      setLoading(false)
      return
    }

    // If Supabase requires email confirmation, there's no active session yet —
    // household setup happens on first real login instead (see App.jsx).
    if (!signUpData.session) {
      setInfo('Account created — check your email to confirm it, then log in below to set up your household.')
      setMode('login')
    }
    // If confirmation is off, signUp already returns a session and onAuthStateChange
    // in App.jsx will pick it up automatically, taking the user to household setup.

    setLoading(false)
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <h1>Meide <span style={{ color: 'var(--accent)' }}>Household</span></h1>
        <p className="sub">Run your home like a business — budget, track, plan.</p>

        {error && <p className="error-text">{error}</p>}
        {info && <p className="muted" style={{ marginBottom: 16 }}>{info}</p>}

        {mode === 'login' ? (
          <form onSubmit={handleLogin}>
            <div className="form-row">
              <label>Email</label>
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div className="form-row">
              <label>Password</label>
              <input type="password" required value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
              {loading ? 'Signing in…' : 'Log In'}
            </button>
            <p style={{ marginTop: 16, textAlign: 'center' }}>
              <button type="button" className="link-btn" onClick={() => { setMode('signup'); setError(''); setInfo('') }}>
                New here? Create an account
              </button>
            </p>
          </form>
        ) : (
          <form onSubmit={handleSignup}>
            <div className="form-row">
              <label>Full Name</label>
              <input required value={fullName} onChange={e => setFullName(e.target.value)} />
            </div>
            <div className="form-row">
              <label>Email</label>
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div className="form-row">
              <label>Password</label>
              <input type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} />
            </div>

            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
              {loading ? 'Creating…' : 'Create Account'}
            </button>
            <p style={{ marginTop: 16, textAlign: 'center' }}>
              <button type="button" className="link-btn" onClick={() => { setMode('login'); setError(''); setInfo('') }}>
                Already have an account? Log in
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  )
}
