import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { currentMonthKey, formatKES, MONTH_NAMES } from '../lib/constants'

function monthOffset(offset) {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() + offset)
  return currentMonthKey(d)
}

export default function Budget({ householdId }) {
  const [monthKey, setMonthKey] = useState(currentMonthKey())
  const [categories, setCategories] = useState([])
  const [budgets, setBudgets] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [showAddCat, setShowAddCat] = useState(false)

  useEffect(() => { load() }, [householdId, monthKey])

  async function load() {
    setLoading(true)
    const { data: cats } = await supabase.from('categories').select('*').eq('household_id', householdId).eq('type', 'expense').order('name')
    const { data: b } = await supabase.from('budgets').select('*').eq('household_id', householdId).eq('month', monthKey)
    setCategories(cats || [])
    const map = {}
    ;(b || []).forEach(row => { map[row.category_id] = row.amount })
    setBudgets(map)
    setLoading(false)
  }

  function handleChange(catId, value) {
    setBudgets(prev => ({ ...prev, [catId]: value }))
  }

  async function saveAll() {
    setSaving(true)
    const rows = categories.map(c => ({
      household_id: householdId,
      category_id: c.id,
      month: monthKey,
      amount: Number(budgets[c.id]) || 0,
    }))
    await supabase.from('budgets').upsert(rows, { onConflict: 'category_id,month' })
    setSaving(false)
  }

  async function addCategory(e) {
    e.preventDefault()
    if (!newCatName.trim()) return
    const { data } = await supabase.from('categories').insert({
      household_id: householdId, name: newCatName.trim(), type: 'expense', is_bill: false,
    }).select().single()
    if (data) setCategories(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
    setNewCatName('')
    setShowAddCat(false)
  }

  const total = categories.reduce((s, c) => s + (Number(budgets[c.id]) || 0), 0)

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Budget</h1>
          <p>Set what you plan to spend, category by category.</p>
        </div>
        <select value={monthKey} onChange={e => setMonthKey(e.target.value)} style={{ padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border)' }}>
          {[-1, 0, 1, 2].map(off => {
            const key = monthOffset(off)
            const d = new Date(key)
            return <option key={key} value={key}>{MONTH_NAMES[d.getMonth()]} {d.getFullYear()}</option>
          })}
        </select>
      </div>

      {loading ? <p className="muted">Loading…</p> : (
        <div className="card">
          <table>
            <thead>
              <tr><th>Category</th><th style={{ textAlign: 'right' }}>Monthly Estimate (KES)</th></tr>
            </thead>
            <tbody>
              {categories.map(c => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td style={{ textAlign: 'right' }}>
                    <input
                      type="number"
                      min="0"
                      value={budgets[c.id] ?? ''}
                      onChange={e => handleChange(c.id, e.target.value)}
                      style={{ width: 140, textAlign: 'right', padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)' }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 20 }}>
            {showAddCat ? (
              <form onSubmit={addCategory} className="form-inline">
                <input placeholder="New category name" value={newCatName} onChange={e => setNewCatName(e.target.value)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)' }} />
                <button className="btn btn-sm">Add</button>
                <button type="button" className="btn btn-sm" onClick={() => setShowAddCat(false)}>Cancel</button>
              </form>
            ) : (
              <button className="btn btn-sm" onClick={() => setShowAddCat(true)}>+ Add category</button>
            )}
            <div style={{ textAlign: 'right' }}>
              <div className="muted">Total planned</div>
              <div style={{ fontWeight: 700, fontSize: 18 }}>{formatKES(total)}</div>
            </div>
          </div>

          <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={saveAll} disabled={saving}>
            {saving ? 'Saving…' : 'Save Budget'}
          </button>
        </div>
      )}
    </div>
  )
}
