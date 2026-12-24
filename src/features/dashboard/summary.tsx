import { useRouter } from 'next/navigation'
import {
  Coins,
  Box,
  Clock3,
  HandCoins,
  TriangleAlert,
  Info,
  ArrowUp,
  ArrowDown,
  MessageSquareWarning,
  CalendarClock,
  UserRoundPlus,
  PackagePlus,
  ReceiptText,
  Handshake,
  type LucideIcon,
} from 'lucide-react'
import { number, period, rupees, shift } from '@/lib/format'
import { percent, type Dashboard, type Counts } from './model'
import { Hint } from '@/components/ui/dialog'

export type Detail = { title: string; value: string; note: string; icon: LucideIcon; tone: string }
const show = (v: number | null, currency = false) =>
  v === null ? 'Unavailable' : currency ? rupees(v) : number(v)
export function indicators(d: Dashboard, month: string): Detail[] {
  const { counts: c } = d
  const pending = percent(c.pending, c.activeGallas)
  const comparison = d.previous ? +(((d.total - d.previous) / d.previous) * 100).toFixed(1) : null
  return [
    {
      title: 'Total Collection',
      value: rupees(d.total),
      note:
        comparison === null
          ? 'Selected month'
          : (comparison >= 0 ? '↑ ' : '↓ ') +
            Math.abs(comparison) +
            '% vs ' +
            period(shift(month, -1), true),
      icon: Coins,
      tone: 'green',
    },
    {
      title: 'Active Gallas',
      value: number(c.activeGallas),
      note: 'Eligible this month',
      icon: Box,
      tone: 'purple',
    },
    {
      title: 'Pending Gallas',
      value: number(c.pending),
      note: pending === null ? 'Awaiting visits' : pending + '% of total',
      icon: Clock3,
      tone: 'gold',
    },
    {
      title: 'Cash Received',
      value: rupees(d.verified),
      note: 'Verified handovers',
      icon: HandCoins,
      tone: 'green',
    },
  ]
}
export function attention(d: Dashboard): Detail[] {
  return [
    {
      title: 'Open Complaints',
      value: number(d.issues),
      note: 'All open and in-review donor issues across months.',
      icon: MessageSquareWarning,
      tone: 'red',
    },
    {
      title: 'Unverified Handovers',
      value: show(d.unverified),
      note: 'Cash submitted for this period and still awaiting confirmation.',
      icon: HandCoins,
      tone: 'gold',
    },
    {
      title: 'Pending Gallas',
      value: number(d.counts.pending),
      note: 'Eligible Gallas without a visit record for this period.',
      icon: CalendarClock,
      tone: 'gold',
    },
    {
      title: 'Outstanding Cash',
      value: show(d.outstanding, true),
      note: 'Sum of outstanding balances by collector. Only verified handovers reduce the balance.',
      icon: TriangleAlert,
      tone: 'red',
    },
  ]
}
export function Stats({ items, open }: { items: Detail[]; open: (detail: Detail) => void }) {
  return (
    <div className="stats">
      {items.map((item) => {
        const { title, value, note, icon: Icon, tone } = item
        const arrow = note.startsWith('↑') || note.startsWith('↓')
        return (
          <button key={title} onClick={() => open(item)} className={'stat ' + tone}>
            <span className="bubble">
              <Icon />
            </span>
            <span className="stat-content">
              <span>{title}</span>
              <strong className={value.length > 9 ? 'long' : ''}>{value}</strong>
              <small>
                {arrow && (note[0] === '↑' ? <ArrowUp /> : <ArrowDown />)}
                {arrow ? note.slice(2) : note}
              </small>
            </span>
          </button>
        )
      })}
    </div>
  )
}
export function Progress({ counts: c }: { counts: Counts }) {
  const done = c.collected + c.empty
  const valid = done + c.closed + c.pending === c.activeGallas
  const pct = valid ? percent(done, c.activeGallas) : null
  return (
    <section className="panel progress-card">
      <h2>
        Monthly Collection Progress{' '}
        <Hint label="Completed visits include collected and empty Gallas. Pending counts only Gallas with no recorded visit.">
          <button aria-label="Completion calculation">
            <Info size={14} />
          </button>
        </Hint>
      </h2>
      <div className="completion">
        <span>
          {!valid
            ? 'Historical counts need reconciliation'
            : c.activeGallas
              ? number(done) + ' of ' + number(c.activeGallas) + ' Gallas completed'
              : 'No eligible Gallas this month'}
        </span>
        <strong>{pct === null ? '—' : pct + '%'}</strong>
      </div>
      <div
        className="track"
        role="progressbar"
        aria-label="Collection completion"
        aria-valuenow={pct ?? undefined}
      >
        <div style={{ width: (pct ?? 0) + '%' }} />
      </div>
      <div className="breakdown">
        {(['collected', 'empty', 'pending'] as const).map((key) => (
          <div key={key}>
            <span>
              <i className={key} />
              {key}
            </span>
            <b>{number(c[key])}</b>
          </div>
        ))}
      </div>
    </section>
  )
}
const actions: [string, LucideIcon, string][] = [
  ['Add Donor', UserRoundPlus, 'primary'],
  ['Add Galla', PackagePlus, 'green'],
  ['Record Collection', ReceiptText, 'gold'],
  ['Cash Handover', Handshake, 'blue'],
]
export function Shortcuts({
  personal = false,
  preview = false,
}: {
  personal?: boolean
  preview?: boolean
}) {
  const router = useRouter()
  return (
    <section className={personal ? 'panel shortcuts personal' : 'panel shortcuts'}>
      <h2>
        Quick Actions <small>{personal ? 'Coming soon' : 'More actions coming soon'}</small>
      </h2>
      <div>
        {actions
          .filter((_, i) => !personal || i === 2 || i === 3)
          .map(([label, Icon, tone]) => (
            <button
              key={label}
              disabled={label !== 'Add Donor' && label !== 'Record Collection'}
              onClick={() =>
                router.push(
                  label === 'Record Collection'
                    ? '/collections' + (preview ? '?preview=1' : '')
                    : preview
                      ? '/donors?preview=1&add=1'
                      : '/donors?add=1',
                )
              }
              className={tone}
            >
              <Icon />
              {label}
            </button>
          ))}
      </div>
    </section>
  )
}
