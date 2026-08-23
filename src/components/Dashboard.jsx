import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { currentMonthKey, formatKES, daysUntil, MONTH_NAMES } from '../lib/constants'

export default function Dashboard({ householdId }) {
  const [loading, setLoading] = useState(true)
  const [txns, setTxns] = useState([])
  const [budgets, setBudgets] = useState([])
  const [categories, setCategories] = useState([])
  const [bills, setBills] = useState([])
  const [lowStock, setLowStock] = useState([])

  const monthKey = currentMonthKey()
  const now = new Date()

  useEffect(() => { load() }, [householdId])

  async function load() {
    setLoading(true)
    const monthStart = monthKey
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString().slice(0, 10)

    const [{ data: cats }, { data: t }, { data: b }, { data: bills }, { data: items }] = await Promise.all([
      supabase.from('categories').select('*').eq('household_id', householdId),
      supabase.from('transactions').select('*').eq('household_id', householdId).gte('txn_date', monthStart).lt('txn_date', nextMonth),
      supabase.from('budgets').select('*').eq('household_id', householdId).eq('month', monthKey),
      supabase.from('bills').select('*').eq('household_id', householdId).order('next_due_date'),
      supabase.from('inventory_items').select('*').eq('household_id', householdId),
    ])

    setCategories(cats || [])
    setTxns(t || [])
    setBudgets(b || [])
    setBills((bills || []).filter(x => daysUntil(x.next_due_date) <= 14))
    setLowStock((items || []).filter(i => Number(i.current_quantity) <= Number(i.reorder_level)))
    setLoading(false)
  }

  const income = txns.filter(t => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0)
  const expense = txns.filter(t => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0)
  const totalBudget = budgets.reduce((s, b) => s + Number(b.amount), 0)
  const net = income - expense

  const catMap = Object.fromEntries(categories.map(c => [c.id, c]))
  const spendByCategory = {}
  txns.filter(t => t.type === 'expense').forEach(t => {
    spendByCategory[t.category_id] = (spendByCategory[t.category_id] || 0) + Number(t.amount)
  })

  const budgetRows = budgets
    .map(b => ({
      ...b,
      name: catMap[b.category_id]?.name || 'Unknown',
      spent: spendByCategory[b.category_id] || 0,
    }))
    .sort((a, b) => (b.spent / (b.amount || 1)) - (a.spent / (a.amount || 1)))

  if (loading) return <p className="muted">Loading dashboard…</p>

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>{MONTH_NAMES[now.getMonth()]} {now.getFullYear()} overview</p>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 28 }}>
        <div className="card">
          <p className="stat-label">Income (this month)</p>
          <p className="stat-value text-income">{formatKES(income)}</p>
        </div>
        <div className="card">
          <p className="stat-label">Expenses (this month)</p>
          <p className="stat-value text-expense">{formatKES(expense)}</p>
        </div>
        <div className="card">
          <p className="stat-label">Net</p>
          <p className="stat-value" style={{ color: net >= 0 ? 'var(--income)' : 'var(--expense)' }}>{formatKES(net)}</p>
        </div>
        <div className="card">
          <p className="stat-label">Total Budgeted</p>
          <p className="stat-value">{formatKES(totalBudget)}</p>
          <p className="stat-sub">{formatKES(expense)} spent so far</p>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <p className="section-title" style={{ marginTop: 0 }}>Budget vs Actual</p>
          {budgetRows.length === 0 && <p className="empty-state">No budget set for this month yet. Go to Budget to set one.</p>}
          {budgetRows.map(row => {
            const pct = row.amount > 0 ? Math.min(100, (row.spent / row.amount) * 100) : 0
            const over = row.spent > row.amount
            return (
              <div key={row.id} style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                  <span>{row.name}</span>
                  <span className={over ? 'text-expense' : 'muted'}>
                    {formatKES(row.spent)} / {formatKES(row.amount)}
                  </span>
                </div>
                <div className="progress-track">
                  <div className={'progress-fill' + (over ? ' over' : '')} style={{ width: pct + '%' }} />
                </div>
              </div>
            )
          })}
        </div>

        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <p className="section-title" style={{ marginTop: 0 }}>Bills Due Soon</p>
            {bills.length === 0 && <p className="empty-state">Nothing due in the next 14 days.</p>}
            {bills.map(bill => {
              const d = daysUntil(bill.next_due_date)
              return (
                <div className="bill-row" key={bill.id}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{bill.name}</div>
                    <div className="muted">{formatKES(bill.amount)}</div>
                  </div>
                  <span className="due-badge" style={{
                    background: d < 0 ? 'var(--danger-soft)' : d <= 3 ? 'var(--warn-soft)' : 'var(--accent-soft)',
                    color: d < 0 ? 'var(--danger)' : d <= 3 ? 'var(--warn)' : 'var(--accent)',
                  }}>
                    {d < 0 ? `${Math.abs(d)}d overdue` : d === 0 ? 'Due today' : `${d}d left`}
                  </span>
                </div>
              )
            })}
          </div>

          {lowStock.length > 0 && (
            <div className="card">
              <p className="section-title" style={{ marginTop: 0 }}>Low Stock</p>
              {lowStock.map(item => (
                <div className="bill-row" key={item.id}>
                  <div>{item.name}</div>
                  <span className="pill pill-warn">{item.current_quantity} {item.unit} left</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
