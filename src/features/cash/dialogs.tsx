'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Modal } from '@/components/ui/dialog'
import { Feedback, useSubmit } from '@/components/ui/live-page'
import { useT } from '@/i18n/provider'
import { rupees } from '@/lib/format'
import type { Fund } from '@/services/funds'
import {
  answerHandover,
  cancelHandover,
  giveCash,
  loadCashOf,
  type Balance,
  type Cash,
  type Handover,
} from './actions'
import { FundPills, statusText } from './cash-app'

export function GiveDialog({
  month,
  mine,
  person,
  close,
  saved,
}: {
  month: string
  mine: Cash
  /** The Admin enters it for someone else. */
  person?: Balance
  close: () => void
  saved: (h: Handover) => void
}) {
  const t = useT()
  const { busy, error, run } = useSubmit()
  const theirs = useQuery({
    queryKey: ['cash-of', month, person?.collectorId],
    queryFn: () => loadCashOf(month, person!.collectorId),
    enabled: !!person,
    retry: false,
    gcTime: 0,
  })
  const cash = person ? (theirs.data?.ok ? theirs.data.data : null) : mine
  const [left, setLeft] = useState<string[]>([])
  const [choosing, setChoosing] = useState(false)
  const [to, setTo] = useState('')
  const [notes, setNotes] = useState('')
  const entries = cash?.entries ?? []
  const picked = entries.filter((e) => !left.includes(e.collectionId))
  const amount = picked.reduce((sum, e) => sum + e.amount, 0)
  const receivers = cash?.receivers.filter((r) => r.id !== cash.collectorId) ?? []

  return (
    <Modal
      className="work-modal"
      title={t('Hand over cash')}
      description={(person ? person.collectorName + ' · ' : '') + t.period(month)}
      close={() => !busy && close()}
    >
      <form
        className="work-form"
        onSubmit={(e) => {
          e.preventDefault()
          void run(
            () =>
              giveCash({
                month,
                amount,
                collectionIds: picked.map((p) => p.collectionId),
                notes,
                ...(to && { toUserId: to }),
                ...(person && { collectorId: person.collectorId }),
              }),
            saved,
          )
        }}
      >
        {!cash ? (
          <p className="muted-note" role="status">
            {theirs.data?.ok === false ? t.message(theirs.data.message) : t('Loading cash…')}
          </p>
        ) : (
          <>
            <div className="summary-box">
              <span>{t('Count the cash. It must be exactly:')}</span>
              <div className="total-line">
                <span>{t('{n} of {all} entries', { n: picked.length, all: entries.length })}</span>
                <strong>{rupees(amount)}</strong>
              </div>
            </div>
            {entries.length > 1 && (
              <button type="button" className="link-btn" onClick={() => setChoosing(!choosing)}>
                {t(choosing ? '− Hide the entries' : '+ Give only some of the entries')}
              </button>
            )}
            {choosing && (
              <div className="pick-list">
                {entries.map((e) => (
                  <label key={e.collectionId} className="check">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={!left.includes(e.collectionId)}
                      onChange={() =>
                        setLeft(
                          left.includes(e.collectionId)
                            ? left.filter((id) => id !== e.collectionId)
                            : [...left, e.collectionId],
                        )
                      }
                    />
                    <span>
                      {e.displayCode} · {e.holderName}
                    </span>
                    <b>{rupees(e.amount)}</b>
                  </label>
                ))}
              </div>
            )}
            <label>
              {t('Given to')}
              <select value={to} disabled={busy} onChange={(e) => setTo(e.target.value)}>
                <option value="">{t('Any Head or the Admin')}</option>
                {receivers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {r.isAdmin ? ' · ' + t('Admin') : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Note (optional)')}
              <input
                placeholder={t('e.g. Cash given at the masjid office')}
                value={notes}
                maxLength={300}
                disabled={busy}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          </>
        )}
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {t('Cancel')}
          </button>
          <button className="solid" disabled={busy || !amount}>
            {busy ? t('Saving…') : t('{amount} given', { amount: rupees(amount) })}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function AnswerDialog({
  handover,
  refuse,
  admin,
  funds,
  close,
  saved,
}: {
  handover: Handover
  refuse: boolean
  admin: boolean
  funds: Fund[]
  close: () => void
  saved: (h: Handover) => void
}) {
  const t = useT()
  const { busy, error, setError, run } = useSubmit()
  const [note, setNote] = useState('')
  const [counted, setCounted] = useState(String(handover.amount))
  const received = Number(counted)
  const different = !refuse && received !== handover.amount
  return (
    <Modal
      className="work-modal"
      title={t(refuse ? 'Cash not received?' : 'Cash received?')}
      description={handover.collectorName + ' · ' + t.period(handover.month)}
      close={() => !busy && close()}
    >
      <form
        className="work-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (refuse && !note.trim()) return setError('Write why this cash was not received.')
          if (!refuse && (!/^\d+$/.test(counted) || !Number.isSafeInteger(received)))
            return setError('Enter whole rupees.')
          if (different && !note.trim()) return setError('Write why the amount is different.')
          void run(
            () =>
              answerHandover({
                id: handover.id,
                status: refuse ? 'REJECTED' : 'VERIFIED',
                ...(!refuse && { receivedAmount: received }),
                verificationNote: note,
              }),
            saved,
          )
        }}
      >
        <div className="summary-box">
          <span>{t('{name} says they gave:', { name: handover.collectorName })}</span>
          <div className="total-line">
            <span>{t('{n} entries', { n: handover.entries.length })}</span>
            <strong>{rupees(handover.amount)}</strong>
          </div>
          <FundPills funds={funds} amounts={handover.funds} />
          {handover.notes && <small>{handover.notes}</small>}
        </div>
        {!refuse &&
          (admin ? (
            <label>
              {t('Amount counted (₹)')}
              <input
                placeholder={t('Enter the counted amount')}
                inputMode="numeric"
                value={counted}
                disabled={busy}
                onChange={(e) => setCounted(e.target.value.trim())}
              />
            </label>
          ) : (
            <p className="muted-note">
              {t(
                'Confirm only after counting. If the amount is different, press Not received and write the reason.',
              )}
            </p>
          ))}
        {(refuse || different) && (
          <label>
            {t(refuse ? 'Why was it not received?' : 'Why is the amount different?')}
            <textarea
              placeholder={t('Write the reason')}
              value={note}
              maxLength={300}
              disabled={busy}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        )}
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {t('Cancel')}
          </button>
          <button className={refuse ? 'ghost danger' : 'solid'} disabled={busy}>
            {busy
              ? t('Saving…')
              : refuse
                ? t('Not received')
                : t('{amount} received', { amount: rupees(Number.isFinite(received) ? received : 0) })}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function DetailDialog({
  handover: h,
  funds,
  own,
  close,
  cancelled,
}: {
  handover: Handover
  funds: Fund[]
  own: boolean
  close: () => void
  cancelled: () => void
}) {
  const t = useT()
  const { busy, error, run } = useSubmit()
  return (
    <Modal
      className="work-modal"
      title={rupees(h.amount) + ' · ' + t(statusText[h.status])}
      description={h.collectorName + ' · ' + t.period(h.month)}
      close={() => !busy && close()}
    >
      <div className="work-form">
        <FundPills funds={funds} amounts={h.funds} />
        <dl className="detail-list">
          <div>
            <dt>{t('Given on')}</dt>
            <dd>{t.dateTime(h.submittedAt)}</dd>
          </div>
          <div>
            <dt>{t('Given to')}</dt>
            <dd>{h.toUserName ?? t('Any Head or the Admin')}</dd>
          </div>
          {h.notes && (
            <div>
              <dt>{t('Note')}</dt>
              <dd>{h.notes}</dd>
            </div>
          )}
          {h.verifiedByName && h.verifiedAt && (
            <div>
              <dt>{t('Answered by')}</dt>
              <dd>
                {h.verifiedByName}
                <span className="cell-sub">{t.dateTime(h.verifiedAt)}</span>
              </dd>
            </div>
          )}
          {h.receivedAmount !== null && h.receivedAmount !== h.amount && (
            <div>
              <dt>{t('Amount counted (₹)')}</dt>
              <dd>{rupees(h.receivedAmount)}</dd>
            </div>
          )}
          {h.verificationNote && (
            <div>
              <dt>{t('Reason')}</dt>
              <dd>{h.verificationNote}</dd>
            </div>
          )}
        </dl>
        {h.entries.length > 0 && (
          <div className="info pick-list">
            {h.entries.map((e) => (
              <p key={e.collectionId}>
                {e.displayCode} · {e.holderName}
                <b>{rupees(e.amount)}</b>
              </p>
            ))}
          </div>
        )}
        <Feedback text={error} />
        <div className="form-buttons">
          {own && h.status === 'PENDING' && (
            <button
              type="button"
              className="ghost danger push"
              disabled={busy}
              onClick={() => void run(() => cancelHandover(h.id), cancelled)}
            >
              {t(busy ? 'Saving…' : 'Take it back')}
            </button>
          )}
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {t('Close')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
