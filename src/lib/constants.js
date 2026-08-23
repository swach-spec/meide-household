export const DEFAULT_EXPENSE_CATEGORIES = [
  'Food',
  'Rent',
  'Electricity',
  'Water',
  'Internet',
  'Airtime',
  'Household Shopping',
  'Vacations',
  'School Fees',
  'Club Fees',
  'Other',
]

export const DEFAULT_INCOME_CATEGORIES = ['Salary', 'Business Income', 'Other Income']

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export function currentMonthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
}

export function formatKES(amount) {
  const n = Number(amount) || 0
  return 'KES ' + n.toLocaleString('en-KE', { maximumFractionDigits: 0 })
}

export function daysUntil(dateStr) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(dateStr)
  target.setHours(0, 0, 0, 0)
  return Math.round((target - today) / (1000 * 60 * 60 * 24))
}
