'use client'
import { useState } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { HandCoins, History, Inbox, Scale } from 'lucide-react'
import { Done, LivePage, MonthField } from '@/components/ui/live-page'
import { useT } from '@/i18n/provider'
import { fundName } from '@/lib/funds'
import { currentMonth, number, rupees } from '@/lib/format'
import { can } from '@/lib/routes'
import type { Fund } from '@/services/funds'
import { loadCash, type Balance, type Handover } from './actions'
import { AnswerDialog, DetailDialog, GiveDialog } from './dialogs'

type Popup =
  { kind: 'give'; for?: Balance } | { kind: 'receive' | 'refuse' | 'detail'; handover: Handover }

const tones = { PENDING: 'gold', VERIFIED: 'good', REJECTED: 'warn', CANCELLED: undefined } as const
export const statusText = {
  PENDING: 'Waiting',
  VERIFIED: 'Received',
  REJECTED: 'Not received',
  CANCELLED: 'Taken back',
} as const

export function CashApp({ initialMonth }: { initialMonth: string }) {
  const t = useT()
  const client = useQueryClient()
  const [month, setMonth] = useState(initialMonth)
  const [popup, setPopup] = useState<Popup | null>(null)
  const [notice, setNotice] = useState('')
  const query = useQuery({
    queryKey: ['cash', month],
    queryFn: () => loadCash(month),
    placeholderData: keepPreviousData,
    retry: false,
  })
  const close = () => setPopup(null)
  function done(text: string) {
    close()
    setNotice(text)
    void client.invalidateQueries({ queryKey: ['cash'] })
  }

  return (
    <LivePage query={query} loading="Loading cash…">
      {({ user, mine, funds, balances, handovers }) => {
        const receives = can(user, 'RECEIVE_CASH')
        const seesAll = receives || can(user, 'VIEW_REPORTS')
        const sum = (key: keyof Omit<Balance, 'collectorId' | 'collectorName'>) =>
          balances.reduce((total, b) => total + b[key], 0)
        const inbox = receives
          ? handovers.filter((h) => h.status === 'PENDING' && h.collectorId !== user.id)
          : []
        const past = handovers.filter((h) => !inbox.includes(h))
        return (
          <main className="work-page" aria-busy={query.isFetching}>
            <section className="stat-row" aria-label={t('Cash summary')}>
              <Stat label={t('Collected')} value={sum('collectedTotal')} note={t.period(month)} />
              <Stat
                label={t(seesAll ? 'Still with collectors' : 'In my hand')}
                value={sum('inHand')}
                note={t('Not handed over yet')}
                tone={sum('inHand') ? 'warn' : undefined}
              />
              <Stat
                label={t('Waiting')}
                value={sum('pendingHandoverTotal')}
                note={t('Given, not confirmed yet')}
              />
              <Stat
                label={t('Received')}
                value={sum('verifiedHandoverTotal')}
                note={t('Confirmed by a Head or the Admin')}
                tone="good"
              />
            </section>

            <Done text={notice} />

            <section className="counting-card">
              <div className="counting-head">
                <h2>
                  <HandCoins size={18} />
                  {t('Cash with me')}
                </h2>
                <div className="counting-options">
                  <MonthField
                    label={t('Month')}
                    value={month}
                    max={currentMonth()}
                    change={(m) => {
                      setNotice('')
                      setMonth(m)
                    }}
                  />
                </div>
              </div>
              <div className="cash-line">
                <div className="count-total">
                  <strong>{rupees(mine.total)}</strong>
                  <span>{t('{n} entries', { n: number(mine.entries.length) })}</span>
                  <FundPills funds={funds} amounts={mine.funds} />
                </div>
                <button
                  className="solid"
                  disabled={!mine.total || query.isPlaceholderData}
                  onClick={() => setPopup({ kind: 'give' })}
                >
                  <HandCoins />
                  {t('Hand over cash')}
                </button>
              </div>
              {mine.otherMonths.length > 0 && (
                <div className="chips" role="group" aria-label={t('Cash of other months')}>
                  <span className="muted-note">{t('Cash of other months is also with you:')}</span>
                  {mine.otherMonths.map((m) => (
                    <button key={m.month} onClick={() => setMonth(m.month)}>
                      {t.period(m.month)}
                      <b>{rupees(m.amount)}</b>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {receives && (
              <section className="gallas-directory">
                <header>
                  <h2>
                    <Inbox />
                    {t('Waiting for your confirmation')}
                    {inbox.length > 0 && (
                      <span className="pill" data-tone="gold">
                        {inbox.length}
                      </span>
                    )}
                  </h2>
                </header>
                {inbox.length > 0 && (
                  <table>
                    <thead>
                      <tr>
                        {['Given by', 'Amount', 'Entries', 'Given on', 'Given to', 'Actions'].map(
                          (h) => (
                            <th key={h}>{t(h)}</th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {inbox.map((h) => (
                        <tr key={h.id}>
                          <th scope="row">
                            <button
                              className="underline"
                              onClick={() => setPopup({ kind: 'detail', handover: h })}
                            >
                              {h.collectorName}
                            </button>
                          </th>
                          <td data-label={t('Amount')} className="amount">
                            {rupees(h.amount)}
                          </td>
                          <td data-label={t('Entries')}>{number(h.entries.length)}</td>
                          <td data-label={t('Given on')}>{t.dateTime(h.submittedAt)}</td>
                          <td data-label={t('Given to')}>{h.toUserName ?? t('Any Head')}</td>
                          <td data-label={t('Actions')} data-wide>
                            <div className="row-actions">
                              <button
                                className="solid"
                                onClick={() => setPopup({ kind: 'receive', handover: h })}
                              >
                                {t('Received')}
                              </button>
                              <button
                                className="danger"
                                onClick={() => setPopup({ kind: 'refuse', handover: h })}
                              >
                                {t('Not received')}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {!inbox.length && (
                  <p>{t('Nobody is waiting for you in {month}.', { month: t.period(month) })}</p>
                )}
              </section>
            )}

            {seesAll && (
              <section className="gallas-directory">
                <header>
                  <h2>
                    <Scale />
                    {t('Who has how much')}
                  </h2>
                </header>
                {balances.length > 0 && (
                  <table>
                    <thead>
                      <tr>
                        {[
                          'Collector',
                          'Collected',
                          'Received',
                          'Waiting',
                          'Still in hand',
                          ...(user.roles.admin ? ['Actions'] : []),
                        ].map((h) => (
                          <th key={h}>{t(h)}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {balances.map((b) => (
                        <tr key={b.collectorId}>
                          <th scope="row">{b.collectorName}</th>
                          <td data-label={t('Collected')} className="amount">
                            {rupees(b.collectedTotal)}
                          </td>
                          <td data-label={t('Received')} className="amount">
                            {rupees(b.verifiedHandoverTotal)}
                          </td>
                          <td data-label={t('Waiting')} className="amount">
                            {rupees(b.pendingHandoverTotal)}
                          </td>
                          <td data-label={t('Still in hand')} className="amount">
                            {rupees(b.inHand)}
                          </td>
                          {user.roles.admin && (
                            <td data-label={t('Actions')} data-wide>
                              {b.inHand > 0 && b.collectorId !== user.id ? (
                                <div className="row-actions">
                                  <button onClick={() => setPopup({ kind: 'give', for: b })}>
                                    {t('Enter for them')}
                                  </button>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {!balances.length && (
                  <p>{t('No collections in {month} yet.', { month: t.period(month) })}</p>
                )}
              </section>
            )}

            <section className="gallas-directory">
              <header>
                <h2>
                  <History />
                  {t(seesAll ? 'All handovers' : 'My handovers')}
                </h2>
              </header>
              {past.length > 0 && (
                <table>
                  <thead>
                    <tr>
                      {['Given by', 'Amount', 'Status', 'Given on', 'Answered by', 'Actions'].map(
                        (h) => (
                          <th key={h}>{t(h)}</th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {past.map((h) => (
                      <tr key={h.id}>
                        <th scope="row">{h.collectorName}</th>
                        <td data-label={t('Amount')} className="amount">
                          {rupees(h.amount)}
                        </td>
                        <td data-label={t('Status')}>
                          <span className="pill" data-tone={tones[h.status]}>
                            {t(statusText[h.status])}
                          </span>
                        </td>
                        <td data-label={t('Given on')}>{t.dateTime(h.submittedAt)}</td>
                        <td data-label={t('Answered by')}>{h.verifiedByName ?? '—'}</td>
                        <td data-label={t('Actions')} data-wide>
                          <div className="row-actions">
                            <button onClick={() => setPopup({ kind: 'detail', handover: h })}>
                              {t('Details')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {!past.length && <p>{t('No handovers in {month} yet.', { month: t.period(month) })}</p>}
            </section>

            {popup?.kind === 'give' && (
              <GiveDialog
                month={month}
                mine={mine}
                person={popup.for}
                close={close}
                saved={(h) =>
                  done(
                    t('{amount} handed over. It shows as received once it is confirmed.', {
                      amount: rupees(h.amount),
                    }),
                  )
                }
              />
            )}
            {(popup?.kind === 'receive' || popup?.kind === 'refuse') && (
              <AnswerDialog
                handover={popup.handover}
                refuse={popup.kind === 'refuse'}
                admin={user.roles.admin}
                funds={funds}
                close={close}
                saved={(h) =>
                  done(
                    h.status === 'VERIFIED'
                      ? t('{amount} received from {name}.', {
                          amount: rupees(h.receivedAmount ?? h.amount),
                          name: h.collectorName,
                        })
                      : t('Marked as not received. The cash is back with {name}.', {
                          name: h.collectorName,
                        }),
                  )
                }
              />
            )}
            {popup?.kind === 'detail' && (
              <DetailDialog
                handover={popup.handover}
                funds={funds}
                own={popup.handover.collectorId === user.id}
                close={close}
                cancelled={() => done(t('Handover taken back. The cash is in hand again.'))}
              />
            )}
          </main>
        )
      }}
    </LivePage>
  )
}

function Stat({
  label,
  value,
  note,
  tone,
}: {
  label: string
  value: number
  note: string
  tone?: 'good' | 'warn'
}) {
  return (
    <div className="stat-card" data-tone={tone}>
      <span>{label}</span>
      <strong>{rupees(value)}</strong>
      <small>{note}</small>
    </div>
  )
}

export function FundPills({
  funds,
  amounts,
}: {
  funds: Fund[]
  amounts: { code: string; amount: number }[]
}) {
  const t = useT()
  if (!amounts.length) return null
  return (
    <div className="pills">
      {amounts.map((f) => (
        <span className="pill" key={f.code}>
          {fundName(funds, f.code, t)} {rupees(f.amount)}
        </span>
      ))}
    </div>
  )
}
