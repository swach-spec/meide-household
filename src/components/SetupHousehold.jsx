import { useState } from 'react'
import { supabase } from '../supabaseClient'

export default function SetupHousehold({ userId, onDone }) {
  const [choice, setChoice] = useState('create')
  const [householdName, setHouseholdName] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    setLoading(true)

    if (choice === 'create') {
      const { data: newId, error: rpcErr } = await supabase.rpc('create_household', {
        household_name: householdName || 'Our Home',
      })

      if (rpcErr) {
        setError(rpcErr.message)
        setLoading(false)
        return
      }

      setInfo(`Household created! Your invite code is: ${newId} — share it with your spouse so they can join. Taking you in…`)
      setTimeout(onDone, 2500)
    } else {
      const { data: joinedId, error: rpcErr } = await supabase.rpc('join_household', {
        invite_code: inviteCode.trim(),
      })

      if (rpcErr) {
        setError(rpcErr.message.includes('Household not found') ? 'Invite code not found. Double-check the code with your spouse.' : rpcErr.message)
        setLoading(false)
        return
      }

      setInfo('Joined the household! Taking you in…')
      setTimeout(onDone, 1200)
    }

    setLoading(false)
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <h1>Set Up Your Household</h1>
        <p className="sub">One-time step. If your spouse already created one, join theirs instead.</p>

        {error && <p className="error-text">{error}</p>}
        {info && <p className="muted" style={{ marginBottom: 16 }}>{info}</p>}

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <label>Choice</label>
            <select value={choice} onChange={e => setChoice(e.target.value)}>
              <option value="create">Create a new household</option>
              <option value="join">Join with invite code</option>
            </select>
          </div>

          {choice === 'create' ? (
            <div className="form-row">
              <label>Household Name</label>
              <input placeholder="e.g. The Kingori Home" value={householdName} onChange={e => setHouseholdName(e.target.value)} />
            </div>
          ) : (
            <div className="form-row">
              <label>Invite Code</label>
              <input placeholder="Paste code from your spouse" value={inviteCode} onChange={e => setInviteCode(e.target.value)} required />
            </div>
          )}

          <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={loading}>
            {loading ? 'Saving…' : choice === 'create' ? 'Create Household' : 'Join Household'}
          </button>
        </form>

        <p style={{ marginTop: 16, textAlign: 'center' }}>
          <button type="button" className="link-btn" onClick={() => supabase.auth.signOut()}>Log out</button>
        </p>
      </div>
    </div>
  )
}
