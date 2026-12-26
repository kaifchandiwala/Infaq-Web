import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useT } from '@/i18n/provider'
import { initials, rupees } from '@/lib/format'
import type { Collector } from './model'

export function Collectors({
  items,
  open,
}: {
  items: Collector[] | null
  open: (c: Collector) => void
}) {
  const t = useT()
  const [expanded, setExpanded] = useState(false)
  const sorted = items?.slice().sort((a, b) => b.outstanding - a.outstanding || b.total - a.total) ?? []
  const rows = expanded ? sorted : sorted.slice(0, 4)
  return (
    <section className="panel reconciliation">
      <h2 id="cash-table-title">
        {t('Collector Reconciliation')}
        {sorted.length > 4 && (
          <button className="more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? t('Show less') : t('View all ({n})', { n: sorted.length })} <ChevronDown />
          </button>
        )}
      </h2>
      {rows.length ? (
        <table aria-labelledby="cash-table-title">
          <thead>
            <tr>
              <th scope="col">{t('Collector')}</th>
              <th scope="col">{t('Collected')}</th>
              <th scope="col">{t('Received')}</th>
              <th scope="col">{t('Outstanding')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c, i) => (
              <tr key={c.id}>
                <th scope="row">
                  <button onClick={() => open(c)}>
                    <span aria-hidden="true" className={'avatar a' + (i % 4)}>
                      {initials(c.name)}
                    </span>
                    <span>{c.name}</span>
                  </button>
                </th>
                <td>{rupees(c.total)}</td>
                <td className="received">{rupees(c.received)}</td>
                <td>
                  <span className={c.outstanding ? 'due' : 'settled'}>{rupees(c.outstanding)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="empty">
          {t(items ? 'No collector balances this month.' : 'Cash handovers unavailable.')}
        </div>
      )}
    </section>
  )
}

export function CollectorInfo({ person: c }: { person: Collector }) {
  const t = useT()
  return (
    <div className="info">
      <h3>{c.name}</h3>
      <p>
        {t('Collected')}
        <b>{rupees(c.total)}</b>
      </p>
      <p>
        {t('Cash received')}
        <b>{rupees(c.received)}</b>
      </p>
      <p>
        {t('Waiting')}
        <b>{rupees(c.awaiting)}</b>
      </p>
      <p>
        {t('Outstanding')}
        <b>{rupees(c.outstanding)}</b>
      </p>
      <small>{t('Cash stays outstanding until a Head or the Admin confirms it.')}</small>
    </div>
  )
}
