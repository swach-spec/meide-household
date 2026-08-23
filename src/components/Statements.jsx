import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { currentMonthKey, formatKES, MONTH_NAMES } from '../lib/constants'

function monthOffset(offset) {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() + offset)
  return currentMonthKey(d)
}

export default function Statements({ householdId }) {
  const [monthKey, setMonthKey] = useState(currentMonthKey())
  const [txns, setTxns] = useState([])
  const [categories, setCategories] = useState([])
  const [budgets, setBudgets] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [householdId, monthKey])

  async function load() {
    setLoading(true)
    const d = new Date(monthKey)
    const nextMonth = new Date(d.getFullYear(), d.getMonth() + 1, 1).toISOString().slice(0, 10)

    const [{ data: t }, { data: cats }, { data: b }] = await Promise.all([
      supabase.from('transactions').select('*').eq('household_id', householdId).gte('txn_date', monthKey).lt('txn_date', nextMonth).order('txn_date'),
      supabase.from('categories').select('*').eq('household_id', householdId),
      supabase.from('budgets').select('*').eq('household_id', householdId).eq('month', monthKey),
    ])
    setTxns(t || [])
    setCategories(cats || [])
    setBudgets(b || [])
    setLoading(false)
  }

  const catMap = Object.fromEntries(categories.map(c => [c.id, c.name]))
  const budgetMap = Object.fromEntries(budgets.map(b => [b.category_id, Number(b.amount)]))

  const expenseByCategory = {}
  const incomeByCategory = {}
  txns.forEach(t => {
    const bucket = t.type === 'income' ? incomeByCategory : expenseByCategory
    bucket[t.category_id] = (bucket[t.category_id] || 0) + Number(t.amount)
  })

  const totalIncome = Object.values(incomeByCategory).reduce((a, b) => a + b, 0)
  const totalExpense = Object.values(expenseByCategory).reduce((a, b) => a + b, 0)
  const totalBudget = Object.values(budgetMap).reduce((a, b) => a + b, 0)

  function exportCSV() {
    const rows = [['Date', 'Type', 'Category', 'Description', 'Amount (KES)']]
    txns.forEach(t => rows.push([t.txn_date, t.type, catMap[t.category_id] || '', t.description || '', t.amount]))
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `statement-${monthKey}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const d = new Date(monthKey)

  return (
    <div>
      <div className="page-header no-print">
        <div>
          <h1>Statements</h1>
          <p>Monthly summary of income, expenses, and budget performance.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <select value={monthKey} onChange={e => setMonthKey(e.target.value)} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border)' }}>
            {[-2, -1, 0, 1].map(off => {
              const key = monthOffset(off)
              const dd = new Date(key)
              return <option key={key} value={key}>{MONTH_NAMES[dd.getMonth()]} {dd.getFullYear()}</option>
            })}
          </select>
          <button className="btn" onClick={exportCSV}>Export CSV</button>
          <button className="btn" onClick={() => window.print()}>Print</button>
        </div>
      </div>

      {loading ? <p className="muted">Loading…</p> : (
        <>
          <div className="grid grid-3" style={{ marginBottom: 20 }}>
            <div className="card">
              <p className="stat-label">Total Income</p>
              <p className="stat-value text-income">{formatKES(totalIncome)}</p>
            </div>
            <div className="card">
              <p className="stat-label">Total Expenses</p>
              <p className="stat-value text-expense">{formatKES(totalExpense)}</p>
            </div>
            <div className="card">
              <p className="stat-label">Net Savings</p>
              <p className="stat-value" style={{ color: totalIncome - totalExpense >= 0 ? 'var(--income)' : 'var(--expense)' }}>
                {formatKES(totalIncome - totalExpense)}
              </p>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <p className="section-title" style={{ marginTop: 0 }}>{MONTH_NAMES[d.getMonth()]} {d.getFullYear()} — Spend by Category</p>
            <table>
              <thead>
                <tr><th>Category</th><th style={{ textAlign: 'right' }}>Budgeted</th><th style={{ textAlign: 'right' }}>Actual</th><th style={{ textAlign: 'right' }}>Variance</th></tr>
              </thead>
              <tbody>
                {Object.keys({ ...budgetMap, ...expenseByCategory }).map(catId => {
                  const budgeted = budgetMap[catId] || 0
                  const actual = expenseByCategory[catId] || 0
                  const variance = budgeted - actual
                  return (
                    <tr key={catId}>
                      <td>{catMap[catId] || 'Uncategorized'}</td>
                      <td style={{ textAlign: 'right' }}>{formatKES(budgeted)}</td>
                      <td style={{ textAlign: 'right' }}>{formatKES(actual)}</td>
                      <td style={{ textAlign: 'right' }} className={variance < 0 ? 'text-expense' : 'text-income'}>
                        {variance < 0 ? '-' : '+'}{formatKES(Math.abs(variance))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr style={{ fontWeight: 700 }}>
                  <td>Total</td>
                  <td style={{ textAlign: 'right' }}>{formatKES(totalBudget)}</td>
                  <td style={{ textAlign: 'right' }}>{formatKES(totalExpense)}</td>
                  <td style={{ textAlign: 'right' }}>{formatKES(totalBudget - totalExpense)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="card">
            <p className="section-title" style={{ marginTop: 0 }}>Full Transaction List</p>
            {txns.length === 0 ? <p className="empty-state">No transactions this month.</p> : (
              <table>
                <thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Note</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
                <tbody>
                  {txns.map(t => (
                    <tr key={t.id}>
                      <td>{t.txn_date}</td>
                      <td><span className={'pill ' + (t.type === 'income' ? 'pill-income' : 'pill-expense')}>{t.type}</span></td>
                      <td>{catMap[t.category_id] || '—'}</td>
                      <td className="muted">{t.description}</td>
                      <td style={{ textAlign: 'right' }}>{formatKES(t.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  )
}
