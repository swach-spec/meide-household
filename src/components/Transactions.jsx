import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatKES } from '../lib/constants'

export default function Transactions({ householdId, userId }) {
  const [categories, setCategories] = useState([])
  const [txns, setTxns] = useState([])
  const [loading, setLoading] = useState(true)
  const [type, setType] = useState('expense')
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [filterType, setFilterType] = useState('all')

  useEffect(() => { load() }, [householdId])

  async function load() {
    setLoading(true)
    const { data: cats } = await supabase.from('categories').select('*').eq('household_id', householdId).order('name')
    const { data: t } = await supabase.from('transactions').select('*').eq('household_id', householdId).order('txn_date', { ascending: false }).order('created_at', { ascending: false }).limit(200)
    setCategories(cats || [])
    setTxns(t || [])
    if (cats && cats.length) setCategoryId(cats.find(c => c.type === 'expense')?.id || cats[0].id)
    setLoading(false)
  }

  useEffect(() => {
    const filtered = categories.filter(c => c.type === type)
    if (filtered.length && !filtered.find(c => c.id === categoryId)) {
      setCategoryId(filtered[0].id)
    }
  }, [type, categories])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!amount || !categoryId) return
    const { data, error } = await supabase.from('transactions').insert({
      household_id: householdId,
      category_id: categoryId,
      type,
      amount: Number(amount),
      description,
      txn_date: date,
      created_by: userId,
    }).select().single()

    if (!error && data) {
      setTxns(prev => [data, ...prev])
      setAmount('')
      setDescription('')
    }
  }

  async function handleDelete(id) {
    await supabase.from('transactions').delete().eq('id', id)
    setTxns(prev => prev.filter(t => t.id !== id))
  }

  const catMap = Object.fromEntries(categories.map(c => [c.id, c.name]))
  const visibleTxns = txns.filter(t => filterType === 'all' || t.type === filterType)
  const catOptions = categories.filter(c => c.type === type)

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Capture Entry</h1>
          <p>Log income and expenses as they happen — takes seconds.</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <form onSubmit={handleSubmit}>
          <div className="form-inline">
            <div className="form-row" style={{ minWidth: 140 }}>
              <label>Type</label>
              <select value={type} onChange={e => setType(e.target.value)}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div className="form-row" style={{ minWidth: 180 }}>
              <label>Category</label>
              <select value={categoryId} onChange={e => setCategoryId(e.target.value)}>
                {catOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-row" style={{ minWidth: 140 }}>
              <label>Amount (KES)</label>
              <input type="number" min="0" step="1" required value={amount} onChange={e => setAmount(e.target.value)} />
            </div>
            <div className="form-row" style={{ minWidth: 150 }}>
              <label>Date</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} />
            </div>
            <div className="form-row" style={{ flex: 1, minWidth: 200 }}>
              <label>Note</label>
              <input placeholder="e.g. Groceries at Naivas" value={description} onChange={e => setDescription(e.target.value)} />
            </div>
            <button className="btn btn-primary" style={{ height: 40 }}>Add</button>
          </div>
        </form>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <p className="section-title" style={{ margin: 0 }}>Recent Entries</p>
          <select value={filterType} onChange={e => setFilterType(e.target.value)} style={{ padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
            <option value="all">All</option>
            <option value="expense">Expenses only</option>
            <option value="income">Income only</option>
          </select>
        </div>

        {loading ? <p className="muted">Loading…</p> : visibleTxns.length === 0 ? (
          <p className="empty-state">No entries yet. Add your first one above.</p>
        ) : (
          <table>
            <thead>
              <tr><th>Date</th><th>Category</th><th>Note</th><th style={{ textAlign: 'right' }}>Amount</th><th></th></tr>
            </thead>
            <tbody>
              {visibleTxns.map(t => (
                <tr key={t.id}>
                  <td>{t.txn_date}</td>
                  <td><span className={'pill ' + (t.type === 'income' ? 'pill-income' : 'pill-expense')}>{catMap[t.category_id] || '—'}</span></td>
                  <td className="muted">{t.description}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }} className={t.type === 'income' ? 'text-income' : 'text-expense'}>
                    {t.type === 'income' ? '+' : '-'}{formatKES(t.amount)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="link-btn" onClick={() => handleDelete(t.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
