// Development only. Never used as a network fallback.
import { months, type View } from './model'
import { currentMonth, shift } from '@/lib/format'
import { permissions } from '@/lib/routes'
const values = [72500, 83400, 78700, 91200, 88000, 102000, 95000, 112000, 105000, 125000, 132000, 148500]
function value(m: string) {
  return values[(Number(m.slice(0, 4)) - 2026) * 12 + Number(m.slice(-2)) - 1] ?? 0
}
export function sampleTrend(from: string, to: string) {
  return months(from, to).map((month) => ({ month, totalAmount: value(month) }))
}
export function sample(month: string): View {
  const total = value(month)
  const part = (n: number) => Math.round((total * n) / 148500)
  const verified = part(120000)
  const first = part(65000),
    second = part(45000)
  const fraction = total ? Math.min(1, total / 148500 + 0.08) : 0
  const collected = Math.round(360 * fraction),
    empty = Math.round(40 * fraction),
    closed = Math.round(20 * fraction)
  const pending = 500 - collected - empty - closed
  const amounts = [part(45000), part(38500), part(35000)]
  amounts.push(total - amounts.reduce((a, b) => a + b, 0))
  const paid = [part(35000), part(32000), part(29000)]
  paid.push(verified - paid.reduce((a, b) => a + b, 0))
  return {
    kind: 'overview',
    user: {
      id: 'preview',
      name: 'Kaif Chandiwala',
      roles: { admin: true, head: false, collector: false },
      permissions: [...permissions],
    },
    data: {
      total,
      currentCash: value(currentMonth()),
      verified,
      outstanding: total - verified,
      issues: 5,
      unverified: total ? 3 : 0,
      counts: { activeGallas: 500, collected, empty, closed, pending },
      previous: value(shift(month, -1)),
      funds: total
        ? [
            { code: 'ZAKAT', name: 'Zakat', amount: first },
            { code: 'SADQA', name: 'Sadqa', amount: second },
            { code: 'LILLAH', name: 'Lillah', amount: total - first - second },
          ]
        : [],
      trend: sampleTrend(shift(month, -11), month),
      collectors: amounts.map((amount, i) => ({
        id: String(i),
        name: 'Collector ' + String.fromCharCode(65 + i),
        total: amount,
        received: paid[i],
        awaiting: i < 3 ? amount - paid[i] : 0,
        outstanding: amount - paid[i],
      })),
    },
  }
}
