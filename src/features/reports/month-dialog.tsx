'use client'
import { useState } from 'react'
import { Modal } from '@/components/ui/dialog'
import { Feedback, useSubmit } from '@/components/ui/live-page'
import { useT } from '@/i18n/provider'
import { number, rupees } from '@/lib/format'
import { closeMonth, reopenMonth, type MonthState } from './actions'

export function MonthDialog({
  month: m,
  close,
  saved,
}: {
  month: MonthState
  close: () => void
  saved: (text: string) => void
}) {
  const t = useT()
  const { busy, error, setError, run } = useSubmit()
  const [reason, setReason] = useState('')
  const month = t.period(m.month)
  const reopen = !!m.closed
  const left = m.cash.waiting + m.cash.inHand
  const { received, acceptedDifference, waiting, inHand, changedAfterDeposit } = m.cash
  return (
    <Modal
      className="work-modal"
      title={reopen ? t('Reopen {month}?', { month }) : t('Close {month}?', { month })}
      close={() => !busy && close()}
    >
      <form
        className="work-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!reopen)
            return void run(
              () => closeMonth(m.month),
              () => saved(t('{month} is closed.', { month })),
            )
          if (reason.trim().length < 3) return setError('Write why this month is being reopened.')
          void run(
            () => reopenMonth(m.month, reason),
            () => saved(t('{month} is open again.', { month })),
          )
        }}
      >
        <dl className="detail-list">
          {(
            [
              ['Total collected', m.totalAmount, true],
              ['Cash received', received, true],
              ['Accepted difference', acceptedDifference, false],
              ['Waiting', waiting, false],
              ['Still in hand', inHand, false],
              ['Changed after the cash was received', changedAfterDeposit, false],
            ] as const
          )
            .filter(([, amount, always]) => always || amount !== 0)
            .map(([label, amount]) => (
              <div key={label}>
                <dt>{t(label)}</dt>
                <dd>{rupees(amount)}</dd>
              </div>
            ))}
          <div>
            <dt>{t('Gallas without an entry')}</dt>
            <dd>{number(m.pendingGallas)}</dd>
          </div>
        </dl>
        {reopen ? (
          <label>
            {t('Reason')}
            <textarea
              placeholder={t('Write the reason')}
              value={reason}
              maxLength={300}
              disabled={busy}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        ) : (
          <p className="muted-note">
            {left > 0
              ? t('{amount} is not received yet. Receive it on the Cash Handovers page first.', {
                  amount: rupees(left),
                })
              : t(
                  'After closing, nobody can add or change entries of this month. Only the Admin can reopen it.',
                )}
          </p>
        )}
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {t('Cancel')}
          </button>
          <button className={reopen ? 'ghost danger' : 'solid'} disabled={busy || (!reopen && left > 0)}>
            {t(busy ? 'Saving…' : reopen ? 'Reopen' : 'Close month')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
