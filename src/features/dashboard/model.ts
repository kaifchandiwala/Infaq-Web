import { shift } from '@/lib/format'
export type Staff = {
  id: string
  name: string
  roles: { admin: boolean; head: boolean; collector: boolean }
  /** Access switched on by the Admin, read from the server with every request. */
  permissions: string[]
}
/** Sees the masjid's totals; everyone else sees their own work. */
export const supervisor = (user: Staff) => user.permissions.includes('VIEW_REPORTS')
export const roleName = (user: Staff) =>
  user.roles.admin ? 'Administrator' : user.roles.head ? 'Head' : 'Collector'
export type Visit = {
  displayCode: string
  area: string
  monthStatus: 'PENDING' | 'CLOSED'
  collectorId: string | null
}
export type Collector = {
  id: string
  name: string
  total: number
  received: number
  awaiting: number
  outstanding: number
}
export type Counts = {
  activeGallas: number
  collected: number
  empty: number
  closed: number
  pending: number
}
export type Dashboard = {
  counts: Counts
  total: number
  /** Cash actually collected in the current calendar month, whatever month is selected. */
  currentCash: number
  verified: number
  outstanding: number | null
  issues: number
  unverified: number | null
  funds: { code: string; name: string; amount: number; labels?: Record<string, string | undefined> }[]
  trend: { month: string; totalAmount: number }[] | null
  previous: number | null
  collectors: Collector[] | null
}
export type Personal = { visits: Visit[]; total: number; verified: number; outstanding: number }
export type View =
  | { kind: 'overview'; user: Staff; data: Dashboard }
  | { kind: 'personal'; user: Staff; data: Personal }
  | { kind: 'error'; message: string }
export function months(from: string, to: string) {
  const list: string[] = []
  for (let m = from; m <= to && list.length < 36; m = shift(m, 1)) list.push(m)
  return list
}
export function percent(done: number, total: number | null) {
  return total && done <= total ? Math.round((done / total) * 100) : null
}
