import { z } from 'zod'
import { type Read, status } from '@/services/staff'
import { currentMonth, shift } from '@/lib/format'
import { months, type Staff, type Dashboard, type Personal } from './model'

const n = z.number().int().nonnegative()
const str = z.string()
const overview = z.object({
  month: str,
  totalAmount: n,
  verifiedCash: n,
  openIssues: n,
  counts: z.object({ activeGallas: n, collected: n, empty: n, closed: n, pending: n }),
  funds: z.array(z.object({ code: str, amount: n })),
})
const pending = z.object({
  items: z.array(
    z.object({
      collectorId: str.nullable(),
      area: str,
      displayCode: str,
      monthStatus: z.enum(['PENDING', 'CLOSED']),
    }),
  ),
})
const cash = z.object({
  month: str,
  items: z.array(z.object({ status: str })),
  summaries: z.array(
    z.object({
      collectorId: str,
      collectorName: str,
      outstandingCash: n,
      collectedTotal: n,
      verifiedHandoverTotal: n,
      pendingHandoverTotal: n,
    }),
  ),
})
const history = z.object({ months: z.array(z.object({ month: str, totalAmount: n })) })
const fundTypes = z.object({
  items: z.array(z.object({ code: str, labels: z.record(str, str.optional()) })),
})

async function optional<T>(request: Promise<T>) {
  try {
    return await request
  } catch (e) {
    if (status(e) === 401 || status(e) === 403) throw e
    return null
  }
}

export async function loadTrend(read: Read, from: string, to: string) {
  const report = await optional(read('reports/summary', history, { fromMonth: from, toMonth: to }))
  if (!report) return null
  const totals = new Map(report.months.map((m) => [m.month, m.totalAmount]))
  return months(from, to).map((month) => ({ month, totalAmount: totals.get(month) ?? 0 }))
}

export async function loadOverview(read: Read, month: string): Promise<Dashboard> {
  const now = currentMonth()
  const [d, trend, types, balances, today] = await Promise.all([
    read('dashboard', overview, { month }),
    loadTrend(read, shift(month, -11), month),
    optional(read('fund-types', fundTypes)),
    optional(read('handovers', cash, { month })),
    month === now ? null : read('dashboard', overview, { month: now }),
  ])
  if (d.month !== month || (today && today.month !== now)) throw Error('Unexpected period')
  if (d.month !== month || (balances && balances.month !== month)) throw Error('Unexpected period')
  const labels = new Map(types?.items.map((item) => [item.code, item.labels]))
  const collectors =
    balances?.summaries.map((c) => ({
      id: c.collectorId,
      name: c.collectorName,
      total: c.collectedTotal,
      received: c.verifiedHandoverTotal,
      awaiting: c.pendingHandoverTotal,
      outstanding: c.outstandingCash,
    })) ?? null
  return {
    counts: d.counts,
    total: d.totalAmount,
    currentCash: today ? today.totalAmount : d.totalAmount,
    verified: d.verifiedCash,
    issues: d.openIssues,
    outstanding: collectors?.reduce((sum, c) => sum + c.outstanding, 0) ?? null,
    unverified: balances?.items.filter((i) => i.status === 'PENDING').length ?? null,
    funds: d.funds.map((f) => ({
      ...f,
      name: labels.get(f.code)?.en ?? f.code,
      labels: labels.get(f.code),
    })),
    trend,
    previous: trend?.at(-2)?.totalAmount ?? null,
    collectors,
  }
}

export async function loadPersonal(read: Read, user: Staff, month: string): Promise<Personal> {
  const [list, balances] = await Promise.all([
    read('pending-gallas', pending, { month }),
    read('handovers', cash, { month }),
  ])
  if (balances.month !== month) throw Error('Unexpected period')
  const mine = balances.summaries.find((r) => r.collectorId === user.id)
  return {
    visits: list.items.filter((v) => v.collectorId === user.id),
    total: mine?.collectedTotal ?? 0,
    verified: mine?.verifiedHandoverTotal ?? 0,
    outstanding: mine?.outstandingCash ?? 0,
  }
}
