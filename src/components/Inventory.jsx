import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

export default function Inventory({ householdId, userId }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', unit: 'unit', current_quantity: '0', reorder_level: '0' })
  const [moveModal, setMoveModal] = useState(null) // { item, type }
  const [moveQty, setMoveQty] = useState('')
  const [moveNote, setMoveNote] = useState('')

  useEffect(() => { load() }, [householdId])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('inventory_items').select('*').eq('household_id', householdId).order('name')
    setItems(data || [])
    setLoading(false)
  }

  async function addItem(e) {
    e.preventDefault()
    const { data } = await supabase.from('inventory_items').insert({
      household_id: householdId,
      name: form.name,
      unit: form.unit,
      current_quantity: Number(form.current_quantity) || 0,
      reorder_level: Number(form.reorder_level) || 0,
    }).select().single()
    if (data) setItems(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
    setShowForm(false)
    setForm({ name: '', unit: 'unit', current_quantity: '0', reorder_level: '0' })
  }

  async function deleteItem(id) {
    await supabase.from('inventory_items').delete().eq('id', id)
    setItems(prev => prev.filter(i => i.id !== id))
  }

  function openMove(item, type) {
    setMoveModal({ item, type })
    setMoveQty('')
    setMoveNote('')
  }

  async function submitMove(e) {
    e.preventDefault()
    const { item, type } = moveModal
    const qty = Number(moveQty)
    if (!qty || qty <= 0) return

    const delta = type === 'restock' ? qty : -qty
    const newQty = Math.max(0, Number(item.current_quantity) + delta)

    await supabase.from('inventory_transactions').insert({
      item_id: item.id, household_id: householdId, type, quantity: qty, note: moveNote, created_by: userId,
    })
    const { data } = await supabase.from('inventory_items').update({ current_quantity: newQty }).eq('id', item.id).select().single()
    if (data) setItems(prev => prev.map(i => i.id === item.id ? data : i))
    setMoveModal(null)
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Inventory</h1>
          <p>Track household stock — food, supplies, anything you restock.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ Add Item</button>
      </div>

      {loading ? <p className="muted">Loading…</p> : (
        <div className="card">
          {items.length === 0 ? <p className="empty-state">No items tracked yet.</p> : (
            <table>
              <thead>
                <tr><th>Item</th><th>Quantity</th><th>Reorder Level</th><th></th></tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const low = Number(item.current_quantity) <= Number(item.reorder_level)
                  return (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>
                        <span className={low ? 'pill pill-warn' : ''}>{item.current_quantity} {item.unit}</span>
                      </td>
                      <td className="muted">{item.reorder_level} {item.unit}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="btn btn-sm" onClick={() => openMove(item, 'restock')}>+ Restock</button>{' '}
                        <button className="btn btn-sm" onClick={() => openMove(item, 'consume')}>− Use</button>{' '}
                        <button className="link-btn" onClick={() => deleteItem(item.id)}>Delete</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Add Inventory Item</h2>
            <form onSubmit={addItem}>
              <div className="form-row">
                <label>Item Name</label>
                <input required placeholder="e.g. Cooking Gas" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Unit</label>
                <input placeholder="e.g. kg, litres, packets" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Starting Quantity</label>
                <input type="number" min="0" value={form.current_quantity} onChange={e => setForm({ ...form, current_quantity: e.target.value })} />
              </div>
              <div className="form-row">
                <label>Reorder Level (alert when at/below this)</label>
                <input type="number" min="0" value={form.reorder_level} onChange={e => setForm({ ...form, reorder_level: e.target.value })} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn" onClick={() => setShowForm(false)} style={{ flex: 1 }}>Cancel</button>
                <button className="btn btn-primary" style={{ flex: 1 }}>Save Item</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {moveModal && (
        <div className="modal-backdrop" onClick={() => setMoveModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>{moveModal.type === 'restock' ? 'Restock' : 'Use'} — {moveModal.item.name}</h2>
            <form onSubmit={submitMove}>
              <div className="form-row">
                <label>Quantity ({moveModal.item.unit})</label>
                <input type="number" min="0" step="any" required value={moveQty} onChange={e => setMoveQty(e.target.value)} />
              </div>
              <div className="form-row">
                <label>Note (optional)</label>
                <input value={moveNote} onChange={e => setMoveNote(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn" onClick={() => setMoveModal(null)} style={{ flex: 1 }}>Cancel</button>
                <button className="btn btn-primary" style={{ flex: 1 }}>Confirm</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
