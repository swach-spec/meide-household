import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { formatKES, daysUntil } from '../lib/constants'

function advanceDate(dateStr, recurrence) {
  const d = new Date(dateStr)
  if (recurrence === 'monthly') d.setMonth(d.getMonth() + 1)
  else if (recurrence === 'yearly') d.setFullYear(d.getFullYear() + 1)
  return d.toISOString().slice(0, 10)
}

export default function BillCalendar({ householdId }) {
  const [bills, setBills] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', amount: '', due_day: '1', recurrence: 'monthly', category_id: '', next_due_date: new Date().toISOString().slice(0, 10) })

  useEffect(() => { load() }, [householdId])

  async function load() {
    setLoading(true)
    const { data: b } = await supabase.from('bills').select('*').eq('household_id', householdId).order('next_due_date')
    const { data: cats } = await supabase.from('categories').select('*').eq('household_id', householdId).eq('type', 'expense').order('name')
    setBills(b || [])
    setCategories(cats || [])
    if (cats && cats.length && !form.category_id) setForm(f => ({ ...f, category_id: cats[0].id }))
    setLoading(false)
  }

  async function addBill(e) {
    e.preventDefault()
    const { data } = await supabase.from('bills').insert({
      household_id: householdId,
      name: form.name,
      amount: Number(form.amount) || 0,
      due_day: Number(form.due_day),
      recurrence: form.recurrence,
      category_id: form.category_id || null,
      next_due_date: form.next_due_date,
    }).select().single()
    if (data) setBills(prev => [...prev, data].sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)))
    setShowForm(false)
    setForm({ name: '', amount: '', due_day: '1', recurrence: 'monthly', category_id: categories[0]?.id || '', next_due_date: new Date().toISOString().slice(0, 10) })
  }

  async function markPaid(bill) {
    // record as a transaction
    await supabase.from('transactions').insert({
      household_id: householdId,
      category_id: bill.category_id,
      type: 'expense',
      amount: bill.amount,
      description: `Bill: ${bill.name}`,
      txn_date: new Date().toISOString().slice(0, 10),
    })

    const next = bill.recurrence === 'once' ? bill.next_due_date : advanceDate(bill.next_due_date, bill.recurrence)
    const { data } = await supabase.from('bills').update({ next_due_date: next }).eq('id', bill.id).select().single()
    if (data) setBills(prev => prev.map(b => b.id === bill.id ? data : b).sort((a, b) => a.next_due_date.localeCompare(b.next_due_date)))
  }

  async function deleteBill(id) {
    await supabase.from('bills').delete().eq('id', id)
    setBills(prev => prev.filter(b => b.id !== id))
  }

  const catMap = Object.fromEntries(categories.map(c => [c.id, c.name]))
  const overdue = bills.filter(b => daysUntil(b.next_due_date) < 0)
  const dueSoon = bills.filter(b => { const d = daysUntil(b.next_due_date); return d >= 0 && d <= 7 })
  const upcoming = bills.filter(b => daysUntil(b.next_due_date) > 7)

  function renderRow(bill) {
    const d = daysUntil(bill.next_due_date)
    return (
      <div className="bill-row" key={bill.id}>
        <div>
          <div style={{ fontWeight: 600 }}>{bill.name}</div>
          <div className="muted">{catMap[bill.category_id] || '—'} · {formatKES(bill.amount)} · due {bill.next_due_date} ({bill.recurrence})</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="due-badge" style={{
            background: d < 0 ? 'var(--danger-soft)' : d <= 3 ? 'var(--warn-soft)' : 'var(--accent-soft)',
            color: d < 0 ? 'var(--danger)' : d <= 3 ? 'var(--warn)' : 'var(--accent)',
          }}>
            {d < 0 ? `${Math.abs(d)}d overdue` : d === 0 ? 'Due today' : `${d}d left`}
          </span>
          <button className="btn btn-sm" onClick={() => markPaid(bill)}>Mark Paid</button>
          <button className="link-btn" onClick={() => deleteBill(bill.id)}>Delete</button>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Bill Calendar</h1>
          <p>Never miss rent, school fees, or utilities again.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Add Bill</button>
      </div>

      {loading ? <p className="muted">Loading…</p> : (
        <>
          {overdue.length > 0 && (
            <div className="card" style={{ marginBottom: 16, borderColor: 'var(--danger)' }}>
              <p className="section-title" style={{ marginTop: 0, color: 'var(--danger)' }}>Overdue</p>
              {overdue.map(renderRow)}
            </div>
          )}
          <div className="card" style={{ marginBottom: 16 }}>
            <p className="section-title" style={{ marginTop: 0 }}>Due This Week</p>
            {dueSoon.length === 0 ? <p className="empty-state">Nothing due in the next 7 days.</p> : dueSoon.map(renderRow)}
          </div>
          <div className="card">
            <p className="section-title" style={{ marginTop: 0 }}>Upcoming</p>
            {upcoming.length === 0 ? <p className="empty-state">No further bills scheduled.</p> : upcoming.map(renderRow)}
          </div>
        </>
      )}

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Add Bill</h2>
            <form onSubmit={addBill}>
              <div className="form-row">
                <label>Bill Name</label>
                <input required placeholder="e.g. Rent" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Category</label>
                <select value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="form-row">
                <label>Amount (KES)</label>
                <input type="number" min="0" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Next Due Date</label>
                <input type="date" required value={form.next_due_date} onChange={e => setForm({ ...form, next_due_date: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Repeats</label>
                <select value={form.recurrence} onChange={e => setForm({ ...form, recurrence: e.target.value })}>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="once">One-off</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn" onClick={() => setShowForm(false)} style={{ flex: 1 }}>Cancel</button>
                <button className="btn btn-primary" style={{ flex: 1 }}>Save Bill</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
