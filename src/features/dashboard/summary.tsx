import { useRouter } from 'next/navigation'
import {
  Coins,
  Box,
  Clock3,
  HandCoins,
  Banknote,
  TriangleAlert,
  Info,
  ArrowUp,
  ArrowDown,
  MessageSquareWarning,
  CalendarClock,
  UserRoundPlus,
  PackagePlus,
  ReceiptText,
  type LucideIcon,
} from 'lucide-react'
import { useT } from '@/i18n/provider'
import type { T } from '@/i18n/translate'
import { can } from '@/lib/routes'
import { currentMonth, number, rupees, shift } from '@/lib/format'
import { percent, type Dashboard, type Counts, type Staff } from './model'
import { Hint } from '@/components/ui/dialog'

export type Detail = { title: string; value: string; note: string; icon: LucideIcon; tone: string }
const show = (v: number | null, currency = false) =>
  v === null ? 'Unavailable' : currency ? rupees(v) : number(v)
/** Titles stay English here because they also identify the item; they are translated on screen. */
export function indicators(d: Dashboard, month: string, t: T): Detail[] {
  const { counts: c } = d
  const pending = percent(c.pending, c.activeGallas)
  const comparison = d.previous ? +(((d.total - d.previous) / d.previous) * 100).toFixed(1) : null
  return [
    {
      title: 'Total Collection',
      value: rupees(d.total),
      note:
        comparison === null
          ? t('Selected month')
          : (comparison >= 0 ? '↑ ' : '↓ ') +
            t('{n}% vs {month}', {
              n: Math.abs(comparison),
              month: t.period(shift(month, -1), true),
            }),
      icon: Coins,
      tone: 'green',
    },
    {
      title: 'Active Gallas',
      value: number(c.activeGallas),
      note: t('Eligible this month'),
      icon: Box,
      tone: 'purple',
    },
    {
      title: 'Pending Gallas',
      value: number(c.pending),
      note: pending === null ? t('Awaiting visits') : t('{n}% of total', { n: pending }),
      icon: Clock3,
      tone: 'gold',
    },
    {
      title: 'Current Month Cash',
      value: rupees(d.currentCash),
      note: t('Collected this month ({month})', { month: t.period(currentMonth(), true) }),
      icon: Banknote,
      tone: 'green',
    },
  ]
}
export function attention(d: Dashboard, t: T): Detail[] {
  return [
    {
      title: 'Open Complaints',
      value: number(d.issues),
      note: t('Complaints of all months that are not answered yet.'),
      icon: MessageSquareWarning,
      tone: 'red',
    },
    {
      title: 'Unverified Handovers',
      value: show(d.unverified),
      note: t('Cash given in this month that nobody has confirmed yet.'),
      icon: HandCoins,
      tone: 'gold',
    },
    {
      title: 'Pending Gallas',
      value: number(d.counts.pending),
      note: t('Gallas without an entry for this month.'),
      icon: CalendarClock,
      tone: 'gold',
    },
    {
      title: 'Outstanding Cash',
      value: show(d.outstanding, true),
      note: t('Cash still with collectors. It goes down when a Head or the Admin confirms it.'),
      icon: TriangleAlert,
      tone: 'red',
    },
  ]
}
export function Stats({ items, open }: { items: Detail[]; open: (detail: Detail) => void }) {
  const t = useT()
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
              <span>{t(title)}</span>
              <strong className={value.length > 9 ? 'long' : ''}>{t(value)}</strong>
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
  const t = useT()
  const done = c.collected + c.empty
  const valid = done + c.closed + c.pending === c.activeGallas
  const pct = valid ? percent(done, c.activeGallas) : null
  return (
    <section className="panel progress-card">
      <h2>
        {t('Monthly Collection Progress')}{' '}
        <Hint
          label={t(
            'Completed visits include collected and empty Gallas. Pending counts only Gallas with no recorded visit.',
          )}
        >
          <button aria-label={t('Completion calculation')}>
            <Info size={14} />
          </button>
        </Hint>
      </h2>
      <div className="completion">
        <span>
          {!valid
            ? t('Counts are not complete for this month')
            : c.activeGallas
              ? t('{done} of {all} Gallas completed', {
                  done: number(done),
                  all: number(c.activeGallas),
                })
              : t('No eligible Gallas this month')}
        </span>
        <strong>{pct === null ? '—' : pct + '%'}</strong>
      </div>
      <div
        className="track"
        role="progressbar"
        aria-label={t('Monthly Collection Progress')}
        aria-valuenow={pct ?? undefined}
      >
        <div style={{ width: (pct ?? 0) + '%' }} />
      </div>
      <div className="breakdown">
        {(
          [
            ['collected', 'Collected'],
            ['empty', 'Empty'],
            ['pending', 'Pending'],
          ] as const
        ).map(([key, label]) => (
          <div key={key}>
            <span>
              <i className={key} />
              {t(label)}
            </span>
            <b>{number(c[key])}</b>
          </div>
        ))}
      </div>
    </section>
  )
}
/** label, icon, tone, destination, and whether it needs access to donors. */
const actions: [string, LucideIcon, string, string, boolean][] = [
  ['Add Donor', UserRoundPlus, 'primary', '/donors?add=1', true],
  ['Add Galla', PackagePlus, 'green', '/donors?galla=1', true],
  ['Record Collection', ReceiptText, 'gold', '/collections', false],
]
export function Shortcuts({ user, preview = false }: { user: Staff; preview?: boolean }) {
  const t = useT()
  const router = useRouter()
  const manage = can(user, 'MANAGE_DONORS')
  return (
    <section className={!manage ? 'panel shortcuts personal' : 'panel shortcuts'}>
      <h2>{t('Quick Actions')}</h2>
      <div>
        {actions
          .filter(([, , , , donors]) => manage || !donors)
          .map(([label, Icon, tone, path]) => (
            <button
              key={label}
              onClick={() =>
                router.push(preview ? path + (path.includes('?') ? '&' : '?') + 'preview=1' : path)
              }
              className={tone}
            >
              <Icon />
              {t(label)}
            </button>
          ))}
      </div>
    </section>
  )
}
