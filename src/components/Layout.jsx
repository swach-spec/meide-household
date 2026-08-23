import { useState } from 'react'
import { supabase } from '../supabaseClient'

const NAV = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'transactions', label: 'Capture Entry' },
  { key: 'budget', label: 'Budget' },
  { key: 'calendar', label: 'Bill Calendar' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'statements', label: 'Statements' },
]

export default function Layout({ page, setPage, children, household, session }) {
  const [copied, setCopied] = useState(false)

  function copyInviteCode() {
    navigator.clipboard.writeText(household.id)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">Meide <span>Household</span></div>
        {NAV.map(item => (
          <button
            key={item.key}
            className={'nav-item' + (page === item.key ? ' active' : '')}
            onClick={() => setPage(item.key)}
          >
            {item.label}
          </button>
        ))}
        <div className="sidebar-footer">
          <div style={{ fontWeight: 600, color: 'var(--ink)' }}>{household?.name}</div>
          <div style={{ marginBottom: 10 }}>{session?.user?.email}</div>
          <button className="link-btn" onClick={copyInviteCode} style={{ display: 'block', marginBottom: 6 }}>
            {copied ? 'Copied!' : 'Copy invite code'}
          </button>
          <button className="link-btn" onClick={() => supabase.auth.signOut()}>Log out</button>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  )
}
