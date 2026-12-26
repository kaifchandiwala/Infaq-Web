import { useState } from 'react'
import { useT } from '@/i18n/provider'
import { currentMonth, shift } from '@/lib/format'
import type { Detail } from './summary'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function MonthPicker({ month, change }: { month: string; change: (month: string) => void }) {
  const t = useT()
  const [year, setYear] = useState(Number(month.slice(0, 4)))
  const now = currentMonth()
  return (
    <>
      <div className="flex items-center justify-between mb-3">
        <button
          aria-label={t('Previous year')}
          className="icon-btn"
          onClick={() => setYear(year - 1)}
          disabled={year <= 1001}
        >
          <ChevronLeft />
        </button>
        <strong>{year}</strong>
        <button
          className="icon-btn"
          aria-label={t('Next year')}
          disabled={year >= Number(now.slice(0, 4))}
          onClick={() => setYear(year + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="months">
        {Array.from({ length: 12 }, (_, i) => {
          const m = year + '-' + String(i + 1).padStart(2, '0')
          return (
            <button key={m} disabled={m > now} aria-pressed={month === m} onClick={() => change(m)}>
              {t.period(m, true)}
            </button>
          )
        })}
      </div>
    </>
  )
}
export function Range({
  from,
  to,
  apply,
}: {
  from: string
  to: string
  apply: (from: string, to: string) => void
}) {
  const t = useT()
  const [end, setEnd] = useState(to)
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        apply(String(new FormData(e.currentTarget).get('start')), end)
      }}
    >
      <p>{t('Choose up to 12 months for the trend chart.')}</p>
      <label>
        {t('From')}
        <input
          type="month"
          required
          name="start"
          defaultValue={from}
          min={end ? shift(end, -11) : undefined}
          max={end}
        />
      </label>
      <label>
        {t('To')}
        <input
          type="month"
          required
          value={end}
          max={currentMonth()}
          onChange={(e) => setEnd(e.target.value)}
        />
      </label>
      <button className="solid">{t('Apply range')}</button>
    </form>
  )
}
export function SearchPanel({ items, open }: { items: Detail[]; open: (d: Detail) => void }) {
  const t = useT()
  const [term, setTerm] = useState('')
  const results = items.filter((item) => t(item.title).toLowerCase().includes(term.trim().toLowerCase()))
  return (
    <div className="form">
      <input
        type="search"
        aria-label={t('Search dashboard')}
        placeholder={t('Find a total, fund or collector')}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
      <div className="info">
        {results.map((v, i) => (
          <button key={i} onClick={() => open(v)}>
            {t(v.title)}
            <b>{t(v.value)}</b>
          </button>
        ))}
        {!results.length && <p>{t('Nothing found.')}</p>}
      </div>
    </div>
  )
}
