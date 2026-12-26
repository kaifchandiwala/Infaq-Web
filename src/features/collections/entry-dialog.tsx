'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Modal } from '@/components/ui/dialog'
import { Feedback, phone, useSubmit } from '@/components/ui/live-page'
import { useT } from '@/i18n/provider'
import { fundName } from '@/lib/funds'
import { rupees } from '@/lib/format'
import type { Fund } from '@/services/funds'
import { correctEntry, loadEntry, type EntryDetail } from './actions'

export const visitText = { COLLECTED: 'Collected', EMPTY: 'Empty', CLOSED: 'Closed' } as const
export const cashText = {
  IN_HAND: { text: 'With collector', tone: 'warn' },
  WAITING: { text: 'Waiting', tone: 'gold' },
  RECEIVED: { text: 'Received', tone: 'good' },
} as const

/** One monthly entry: the amounts, where its cash is, and the correction form. */
export function EntryDialog({
  id,
  title,
  correcting = false,
  close,
  saved,
}: {
  id: string
  title: string
  correcting?: boolean
  close: () => void
  saved: (text: string) => void
}) {
  const t = useT()
  const [edit, setEdit] = useState(correcting)
  const query = useQuery({
    queryKey: ['entry', id],
    queryFn: () => loadEntry(id),
    retry: false,
    gcTime: 0,
  })
  const data = query.data?.ok ? query.data.data : null
  const c = data?.collection
  return (
    <Modal
      className="work-modal"
      title={title}
      description={c ? c.donorName + ' · ' + t.period(c.month) : undefined}
      close={close}
    >
      {!data || !c ? (
        <p role="status">
          {query.data?.ok === false
            ? t.message(query.data.message)
            : t(query.isError ? 'Check your connection and try again.' : 'Loading entry…')}
        </p>
      ) : edit && c.canCorrect ? (
        <Correct
          entry={c}
          funds={data.funds}
          back={correcting ? close : () => setEdit(false)}
          saved={() => saved(t('Corrected {code}.', { code: c.displayCode }))}
        />
      ) : (
        <div className="work-form">
          {correcting && !c.canCorrect && (
            <p className="muted-note">{t('This entry cannot be corrected by you.')}</p>
          )}
          <dl className="detail-list">
            <div>
              <dt>{t('Recorded')}</dt>
              <dd>
                {t.dateTime(c.collectedAt)}
                {c.collectorName && <span className="cell-sub">{c.collectorName}</span>}
              </dd>
            </div>
            <div>
              <dt>{t('Donor')}</dt>
              <dd>
                {c.donorName}
                <a className="cell-sub underline" href={'tel:+91' + c.donorMobile}>
                  {phone(c.donorMobile)}
                </a>
              </dd>
            </div>
            {c.status === 'COLLECTED' ? (
              c.funds.map((f) => (
                <div key={f.code}>
                  <dt>{fundName(data.funds, f.code, t)}</dt>
                  <dd>{rupees(f.amount)}</dd>
                </div>
              ))
            ) : (
              <div>
                <dt>{t('Visit status')}</dt>
                <dd>{t(visitText[c.status])}</dd>
              </div>
            )}
            <div>
              <dt>{t('Total')}</dt>
              <dd>{rupees(c.totalAmount)}</dd>
            </div>
            {c.receiptNo && (
              <div>
                <dt>{t('Receipt')}</dt>
                <dd>{c.receiptNo}</dd>
              </div>
            )}
            {c.cash && (
              <div>
                <dt>{t('Cash')}</dt>
                <dd>
                  <span className="pill" data-tone={cashText[c.cash.status].tone}>
                    {t(cashText[c.cash.status].text)}
                  </span>
                  {c.cash.receivedByName && (
                    <span className="cell-sub">
                      {c.cash.receivedByName}
                      {c.cash.receivedAt ? ' · ' + t.date(c.cash.receivedAt) : ''}
                    </span>
                  )}
                </dd>
              </div>
            )}
          </dl>
          {data.revisions.length > 0 && (
            <div className="summary-box">
              <strong>{t('Corrections')}</strong>
              {data.revisions.map((r) => (
                <span key={r.revision}>
                  {rupees(r.before.totalAmount)} → {rupees(r.after.totalAmount)} · {r.changedByName} ·{' '}
                  {t.date(r.changedAt)}
                  <span className="cell-sub">{r.reason}</span>
                </span>
              ))}
            </div>
          )}
          <div className="form-buttons">
            {c.canCorrect && (
              <button type="button" className="ghost push" onClick={() => setEdit(true)}>
                {t('Correct this entry')}
              </button>
            )}
            <button type="button" className="ghost" onClick={close}>
              {t('Close')}
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function Correct({
  entry,
  funds,
  back,
  saved,
}: {
  entry: EntryDetail['collection']
  funds: Fund[]
  back: () => void
  saved: () => void
}) {
  const t = useT()
  const { busy, error, setError, run } = useSubmit()
  const [reason, setReason] = useState('')
  const [amounts, setAmounts] = useState<Record<string, string>>(
    Object.fromEntries(entry.funds.map((f) => [f.code, String(f.amount)])),
  )
  // A fund that is switched off now stays editable on entries that already use it.
  const shown = funds.filter((f) => f.active || entry.funds.some((e) => e.code === f.code))
  const lines = shown
    .map((f) => ({ code: f.code, amount: Number(amounts[f.code] || 0) }))
    .filter((f) => f.amount !== 0)
  const total = lines.reduce((sum, f) => sum + f.amount, 0)
  return (
    <form
      className="work-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (lines.some((f) => !Number.isSafeInteger(f.amount) || f.amount < 0))
          return setError('Enter whole rupees for each amount.')
        if (!reason.trim()) return setError('Write why this entry is being corrected.')
        void run(
          () =>
            correctEntry({ id: entry.id, status: total ? 'COLLECTED' : 'EMPTY', funds: lines, reason }),
          saved,
        )
      }}
    >
      {shown.map((f) => (
        <label key={f.code}>
          {t.label(f.labels, f.code)} (₹)
          <input
            inputMode="numeric"
            placeholder="0"
            value={amounts[f.code] ?? ''}
            disabled={busy}
            onChange={(e) => setAmounts({ ...amounts, [f.code]: e.target.value.trim() })}
          />
        </label>
      ))}
      <div className="total-line">
        <span>
          {t('Was {amount}', { amount: rupees(entry.totalAmount) })}
          {!total && ' · ' + t('₹0 marks the box empty')}
        </span>
        <strong>{rupees(Number.isFinite(total) ? total : 0)}</strong>
      </div>
      <label>
        {t('Reason')} <small>{t('The donor sees the corrected amount.')}</small>
        <textarea
          placeholder={t('Write the reason')}
          value={reason}
          maxLength={500}
          disabled={busy}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      <Feedback text={error} />
      <div className="form-buttons">
        <button type="button" className="ghost" disabled={busy} onClick={back}>
          {t('Back')}
        </button>
        <button className="solid" disabled={busy}>
          {t(busy ? 'Saving…' : 'Save correction')}
        </button>
      </div>
    </form>
  )
}
