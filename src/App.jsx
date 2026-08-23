import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import Auth from './components/Auth'
import SetupHousehold from './components/SetupHousehold'
import Layout from './components/Layout'
import Dashboard from './components/Dashboard'
import Budget from './components/Budget'
import Transactions from './components/Transactions'
import BillCalendar from './components/BillCalendar'
import Inventory from './components/Inventory'
import Statements from './components/Statements'

export default function App() {
  const [session, setSession] = useState(null)
  const [household, setHousehold] = useState(null)
  const [householdChecked, setHouseholdChecked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState('dashboard')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setHousehold(null); setHouseholdChecked(false); return }
    loadHousehold(session.user.id)
  }, [session])

  async function loadHousehold(userId) {
    setHouseholdChecked(false)
    const { data, error } = await supabase
      .from('household_members')
      .select('household_id, households(id, name)')
      .eq('user_id', userId)
      .maybeSingle()

    if (!error && data) {
      setHousehold(data.households)
    } else {
      setHousehold(null)
    }
    setHouseholdChecked(true)
  }

  if (loading) return null
  if (!session) return <Auth />
  if (!householdChecked) return null
  if (!household) {
    return <SetupHousehold userId={session.user.id} onDone={() => loadHousehold(session.user.id)} />
  }

  const pages = {
    dashboard: <Dashboard householdId={household.id} />,
    budget: <Budget householdId={household.id} />,
    transactions: <Transactions householdId={household.id} userId={session.user.id} />,
    calendar: <BillCalendar householdId={household.id} />,
    inventory: <Inventory householdId={household.id} userId={session.user.id} />,
    statements: <Statements householdId={household.id} />,
  }

  return (
    <Layout page={page} setPage={setPage} household={household} session={session}>
      {pages[page]}
    </Layout>
  )
}
