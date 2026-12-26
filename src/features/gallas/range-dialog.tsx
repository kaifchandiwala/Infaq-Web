'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Modal } from '@/components/ui/dialog'
import { Feedback, useSubmit } from '@/components/ui/live-page'
import { useT } from '@/i18n/provider'
import { assignGallas, countRange, type Person } from './actions'
import { assignedText } from './gallas-app'

export function RangeDialog({
  collectors,
  close,
  saved,
}: {
  collectors: Person[]
  close: () => void
  saved: (text: string) => void
}) {
  const t = useT()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [collector, setCollector] = useState('')
  const { busy, error, run } = useSubmit()
  const valid = /^\d{1,6}$/.test(from) && /^\d{1,6}$/.test(to) && +from > 0 && +from <= +to
  const range = { fromNumber: Number(from), toNumber: Number(to) }
  const count = useQuery({
    queryKey: ['galla-range', range],
    queryFn: () => countRange(range),
    enabled: valid,
    retry: false,
    gcTime: 0,
  })
  const found = valid && count.data?.ok ? count.data.data : null
  return (
    <Modal
      className="work-modal"
      title={t('Assign by number')}
      description={t('Example: 1 to 50 gives every Galla numbered 1 to 50 to one collector.')}
      close={() => !busy && close()}
    >
      <form
        className="work-form"
        onSubmit={(e) => {
          e.preventDefault()
          void run(
            () => assignGallas({ ...range, collectorId: collector === 'none' ? null : collector }),
            ({ updatedCount }) => saved(assignedText(t, updatedCount, collector, collectors)),
          )
        }}
      >
        <div className="two keep">
          <label>
            {t('From number')}
            <input
              placeholder={t('e.g. 1')}
              inputMode="numeric"
              value={from}
              disabled={busy}
              onChange={(e) => setFrom(e.target.value.trim())}
            />
          </label>
          <label>
            {t('To number')}
            <input
              placeholder={t('e.g. 50')}
              inputMode="numeric"
              value={to}
              disabled={busy}
              onChange={(e) => setTo(e.target.value.trim())}
            />
          </label>
        </div>
        <label>
          {t('Assign to')}
          <select value={collector} disabled={busy} onChange={(e) => setCollector(e.target.value)}>
            <option value="">{t('Choose a collector')}</option>
            {collectors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="none">{t('Take back (no collector)')}</option>
          </select>
        </label>
        <p className="muted-note" role="status">
          {!valid
            ? t('Enter the first and the last number.')
            : found
              ? t('{n} active Gallas in this range, {free} without a collector.', {
                  n: found.total,
                  free: found.unassigned,
                })
              : count.data?.ok === false
                ? t.message(count.data.message)
                : t('Counting…')}
        </p>
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {t('Cancel')}
          </button>
          <button className="solid" disabled={busy || !collector || !found?.total}>
            {t(busy ? 'Saving…' : 'Assign')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
