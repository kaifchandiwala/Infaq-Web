import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { initials, rupees } from '@/lib/format'
import type { Collector } from './model'

export function Collectors({
  items,
  open,
}: {
  items: Collector[] | null
  open: (c: Collector) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const sorted = items?.slice().sort((a, b) => b.outstanding - a.outstanding || b.total - a.total) ?? []
  const rows = expanded ? sorted : sorted.slice(0, 4)
  return (
    <section className="panel reconciliation">
      <h2 id="cash-table-title">
        Collector Reconciliation
        {sorted.length > 4 && (
          <button className="more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Show less' : 'View all (' + sorted.length + ')'} <ChevronDown />
          </button>
        )}
      </h2>
      {rows.length ? (
        <table aria-labelledby="cash-table-title">
          <thead>
            <tr>
              <th scope="col">Collector</th>
              <th scope="col">Collected</th>
              <th scope="col">
                <span>Cash </span>Received
              </th>
              <th scope="col">Outstanding</th>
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
          {items ? 'No collector balances this month.' : 'Cash handovers unavailable.'}
        </div>
      )}
    </section>
  )
}

export function CollectorInfo({ person: c }: { person: Collector }) {
  return (
    <div className="info">
      <h3>{c.name}</h3>
      <p>
        Collected<b>{rupees(c.total)}</b>
      </p>
      <p>
        Cash received<b>{rupees(c.received)}</b>
      </p>
      <p>
        Awaiting verification<b>{rupees(c.awaiting)}</b>
      </p>
      <p>
        Outstanding<b>{rupees(c.outstanding)}</b>
      </p>
      <small>Only verified handovers reduce the outstanding balance.</small>
    </div>
  )
}
