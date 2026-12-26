'use client'
import { useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, ChartColumn, Download, Printer } from 'lucide-react'
import { Done, LivePage, MonthField } from '@/components/ui/live-page'
import { useT } from '@/i18n/provider'
import type { T } from '@/i18n/translate'
import { downloadCsv } from '@/lib/csv'
import { fundName } from '@/lib/funds'
import { number, rupees, shift } from '@/lib/format'
import { can } from '@/lib/routes'
import type { Fund } from '@/services/funds'
import { loadReports, type MonthState, type Report } from './actions'
import { MonthDialog } from './month-dialog'

type Types = { code: string; labels: Record<string, string | undefined> }[]
type Table = { title: string; head: string[]; rows: (string | number)[][]; money: number[] }

/** The same tables are shown, printed and downloaded. */
function tables(r: Report, funds: Fund[], types: Types, t: T): Table[] {
  const type = (code: string) => {
    const found = types.find((x) => x.code === code)
    return found ? t.label(found.labels, code) : code
  }
  const visits = [t('Collected visits'), t('Empty'), t('Closed')]
  return [
    {
      title: t('Month by month'),
      head: [t('Month'), t('Amount'), ...visits],
      rows: r.months.map((m) => [t.period(m.month), m.totalAmount, m.collected, m.empty, m.closed]),
      money: [1],
    },
    {
      title: t('Donation types'),
      head: [t('Fund'), t('Amount')],
      rows: r.funds.map((f) => [fundName(funds, f.code, t), f.amount]),
      money: [1],
    },
    {
      title: t('Collectors'),
      head: [t('Collector'), t('Amount'), ...visits],
      rows: r.collectors.map((c) => [c.collectorName, c.totalAmount, c.collected, c.empty, c.closed]),
      money: [1],
    },
    {
      title: t('Areas'),
      head: [t('Area'), t('Amount'), t('Collected visits'), t('Gallas')],
      rows: r.areas.map((a) => [a.area, a.totalAmount, a.collected, a.gallas]),
      money: [1],
    },
    {
      title: t('Galla types'),
      head: [t('Type'), t('Amount'), t('Collected visits')],
      rows: r.categories.map((c) => [type(c.placeType), c.totalAmount, c.collected]),
      money: [1],
    },
    {
      title: t('Highest Gallas'),
      head: [t('Galla'), t('Kept by'), t('Amount')],
      rows: r.topGallas.map((g) => [g.displayCode, g.holderName, g.totalAmount]),
      money: [2],
    },
  ]
}

export function ReportsApp({ currentMonth }: { currentMonth: string }) {
  const t = useT()
  const client = useQueryClient()
  const [from, setFrom] = useState(shift(currentMonth, -5))
  const [to, setTo] = useState(currentMonth)
  const [popup, setPopup] = useState<MonthState | null>(null)
  const [notice, setNotice] = useState('')
  const query = useQuery({
    queryKey: ['reports', from, to],
    queryFn: () => loadReports(from, to),
    placeholderData: keepPreviousData,
    retry: false,
  })
  return (
    <LivePage query={query} loading="Loading reports…">
      {({ user, report, months, funds, types }) => {
        const lists = report ? tables(report, funds, types, t) : []
        return (
          <main className="work-page" aria-busy={query.isFetching}>
            {report && (
              <>
                <section className="counting-card">
                  <div className="counting-head">
                    <h2>
                      <ChartColumn size={18} />
                      {t('{from} to {to}', {
                        from: t.period(report.fromMonth),
                        to: t.period(report.toMonth),
                      })}
                    </h2>
                    <div className="counting-options no-print">
                      <MonthField
                        label={t('From')}
                        value={from}
                        max={currentMonth}
                        change={(m) => {
                          setFrom(m)
                          if (m > to) setTo(m)
                        }}
                      />
                      <MonthField
                        label={t('To')}
                        value={to}
                        max={currentMonth}
                        change={(m) => {
                          setTo(m)
                          if (m < from) setFrom(m)
                        }}
                      />
                      <button
                        className="ghost"
                        onClick={() =>
                          downloadCsv(
                            'report-' + report.fromMonth + '-to-' + report.toMonth + '.csv',
                            lists.flatMap((l) => [[l.title], l.head, ...l.rows, []]),
                          )
                        }
                      >
                        <Download size={16} /> CSV
                      </button>
                      <button className="ghost" onClick={() => window.print()}>
                        <Printer size={16} /> {t('Print')}
                      </button>
                    </div>
                  </div>
                </section>
                <section className="stat-row" aria-label={t('Totals')}>
                  <div className="stat-card" data-tone="good">
                    <span>{t('Total collection')}</span>
                    <strong>{rupees(report.totals.totalAmount)}</strong>
                    <small>{t('{n} months', { n: report.months.length })}</small>
                  </div>
                  {(
                    [
                      ['Collected visits', report.totals.collected, 'Boxes with money'],
                      ['Empty', report.totals.empty, 'Boxes with ₹0'],
                      ['Closed', report.totals.closed, 'House or shop was locked'],
                    ] as const
                  ).map(([label, value, note]) => (
                    <div className="stat-card" key={label}>
                      <span>{t(label)}</span>
                      <strong>{number(value)}</strong>
                      <small>{t(note)}</small>
                    </div>
                  ))}
                </section>
              </>
            )}

            <Done text={notice} />

            <section className="gallas-directory no-print">
              <header>
                <h2>
                  <CalendarCheck />
                  {t('Month closing')}
                </h2>
                <small>
                  {t('A closed month cannot be changed. Close it after all its cash is received.')}
                </small>
              </header>
              {months.length > 0 && (
                <table>
                  <thead>
                    <tr>
                      {[
                        'Month',
                        'Total',
                        'Cash received',
                        'Not received yet',
                        'Pending Gallas',
                        'Status',
                        'Actions',
                      ].map((h) => (
                        <th key={h}>{t(h)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {months.map((m) => {
                      const left = m.cash.waiting + m.cash.inHand
                      return (
                        <tr key={m.month}>
                          <th scope="row">{t.period(m.month)}</th>
                          <td data-label={t('Total')} className="amount">
                            {rupees(m.totalAmount)}
                          </td>
                          <td data-label={t('Cash received')} className="amount">
                            {rupees(m.cash.received)}
                          </td>
                          <td data-label={t('Not received yet')} className="amount">
                            {rupees(left)}
                          </td>
                          <td data-label={t('Pending Gallas')}>{number(m.pendingGallas)}</td>
                          <td data-label={t('Status')}>
                            <span
                              className="pill"
                              data-tone={m.closed ? 'good' : m.isOver ? 'gold' : undefined}
                            >
                              {t(m.closed ? 'Closed' : m.isOver ? 'Open' : 'Running')}
                            </span>
                            {m.closed && (
                              <span className="cell-sub">
                                {m.closed.byName} · {t.date(m.closed.at)}
                              </span>
                            )}
                          </td>
                          <td data-label={t('Actions')} data-wide>
                            {m.closed && user.roles.admin ? (
                              <div className="row-actions">
                                <button className="danger" onClick={() => setPopup(m)}>
                                  {t('Reopen')}
                                </button>
                              </div>
                            ) : !m.closed && m.isOver && can(user, 'CLOSE_MONTH') ? (
                              <div className="row-actions">
                                <button className="solid" onClick={() => setPopup(m)}>
                                  {t('Close month')}
                                </button>
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}
              {!months.length && <p>{t('No collections yet.')}</p>}
            </section>

            {lists.map((l) => (
              <section className="gallas-directory" key={l.title}>
                <header>
                  <h2>{l.title}</h2>
                </header>
                {l.rows.length > 0 && (
                  <table>
                    <thead>
                      <tr>
                        {l.head.map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {l.rows.map((row, i) => (
                        <tr key={i}>
                          {row.map((cell, j) => {
                            const text = l.money.includes(j)
                              ? rupees(Number(cell))
                              : typeof cell === 'number'
                                ? number(cell)
                                : cell
                            return j === 0 ? (
                              <th scope="row" key={j}>
                                {text}
                              </th>
                            ) : (
                              <td
                                key={j}
                                data-label={l.head[j]}
                                className={l.money.includes(j) ? 'amount' : undefined}
                              >
                                {text}
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {!l.rows.length && <p>{t('No collections in this period.')}</p>}
              </section>
            ))}

            {popup && (
              <MonthDialog
                month={popup}
                close={() => setPopup(null)}
                saved={(text) => {
                  setPopup(null)
                  setNotice(text)
                  void client.invalidateQueries({ queryKey: ['reports'] })
                }}
              />
            )}
          </main>
        )
      }}
    </LivePage>
  )
}
