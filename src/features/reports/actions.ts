'use server'
import { z } from 'zod'
import { guarded, monthParam } from '@/services/guard'
import { readFunds } from '@/services/funds'
import { can } from '@/lib/routes'

const n = z.number()
const month = z.string().regex(monthParam)
const report = z.object({
  fromMonth: z.string(),
  toMonth: z.string(),
  totals: z.object({ totalAmount: n, collected: n, empty: n, closed: n }),
  months: z.array(z.object({ month: z.string(), totalAmount: n, collected: n, empty: n, closed: n })),
  funds: z.array(z.object({ code: z.string(), amount: n })),
  areas: z.array(z.object({ area: z.string(), totalAmount: n, collected: n, gallas: n })),
  categories: z.array(z.object({ placeType: z.string(), totalAmount: n, collected: n })),
  collectors: z.array(
    z.object({
      collectorId: z.string(),
      collectorName: z.string(),
      totalAmount: n,
      collected: n,
      empty: n,
      closed: n,
    }),
  ),
  topGallas: z.array(
    z.object({ gallaId: z.string(), displayCode: z.string(), holderName: z.string(), totalAmount: n }),
  ),
})
export type Report = z.infer<typeof report>

const monthState = z.object({
  month: z.string(),
  totalAmount: n,
  collected: n,
  empty: n,
  closedGallas: n,
  pendingGallas: n,
  cash: z.object({
    received: n,
    acceptedDifference: n,
    waiting: n,
    inHand: n,
    changedAfterDeposit: n,
  }),
  isOver: z.boolean(),
  closed: z.object({ byName: z.string().nullable(), at: z.string() }).nullable(),
  lastReopened: z
    .object({ byName: z.string().nullable(), at: z.string(), reason: z.string().nullable() })
    .nullable(),
})
export type MonthState = z.infer<typeof monthState>

export async function loadReports(from: string, to: string) {
  const range = { fromMonth: month.parse(from), toMonth: month.parse(to) }
  return guarded('/reports', 'Could not load the reports.', async ({ user, read }) => {
    const [summary, months, funds, types] = await Promise.all([
      can(user, 'VIEW_REPORTS') ? read('reports/summary', report, range) : null,
      read('months', z.object({ items: z.array(monthState) })),
      readFunds(read),
      read(
        'galla-categories',
        z.object({
          items: z.array(
            z.object({ code: z.string(), labels: z.record(z.string(), z.string().optional()) }),
          ),
        }),
      ),
    ])
    return { user, report: summary, months: months.items, funds, types: types.items }
  })
}

export async function closeMonth(input: string) {
  const path = 'months/' + month.parse(input) + '/close'
  return guarded('/reports', 'Could not close this month.', ({ post }) => post(path, monthState, {}))
}

export async function reopenMonth(input: string, reason: string) {
  const path = 'months/' + month.parse(input) + '/reopen'
  const body = { reason: z.string().trim().min(3).max(300).parse(reason) }
  return guarded('/reports', 'Could not reopen this month.', ({ post }) => post(path, monthState, body))
}
