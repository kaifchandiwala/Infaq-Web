'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { CheckCircle2, ClipboardCheck, Clock, Search, BookOpen } from 'lucide-react'
import { PortalFrame, usePortalExit } from '@/components/layout/portal'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { Modal } from '@/components/ui/dialog'
import { Done } from '@/components/ui/live-page'
import { cashText, EntryDialog, visitText } from '@/features/collections/entry-dialog'
import { useT } from '@/i18n/provider'
import type { T } from '@/i18n/translate'
import { fundName } from '@/lib/funds'
import { rupees } from '@/lib/format'
import { listCollections, listPendingBoxes, lookupActiveBoxes, recordBoxCollection } from './actions'

type Data = Awaited<ReturnType<typeof listCollections>>
type BoxOption = {
  id: string
  displayCode: string
  donorName: string
  donorMobile?: string
  holderName: string
  collectorName: string | null
  area: string
}
type PendingBox = {
  id: string
  displayCode: string
  holderName: string
  donorName: string
  donorMobile: string
  area: string
  collectorName: string | null
  monthStatus: 'PENDING' | 'CLOSED'
  canRecord: boolean
}

function savedText(
  t: T,
  box: { displayCode: string; donorName: string },
  status: 'COLLECTED' | 'EMPTY' | 'CLOSED',
  total: number,
) {
  const what =
    status === 'COLLECTED' ? rupees(total) : t(status === 'EMPTY' ? 'empty' : 'closed, visit again')
  return t('Saved Box {code} ({name}) – {what}.', {
    code: box.displayCode,
    name: box.donorName,
    what,
  })
}

export function Register({
  initialMonth,
  initialTab = 'register',
  sample,
}: {
  initialMonth: string
  initialTab?: 'register' | 'pending'
  sample?: Pick<Data, 'items' | 'user' | 'funds'> & {
    boxes?: BoxOption[]
    pending?: PendingBox[]
  }
}) {
  const t = useT()
  const [month, setMonth] = useState(initialMonth),
    [viewTab, setViewTab] = useState<'register' | 'pending'>(initialTab),
    [state, setState] = useState(''),
    [cash, setCash] = useState(''),
    [input, setInput] = useState(''),
    [q, setQ] = useState(''),
    [pendingSearch, setPendingSearch] = useState('')
  const [pages, setPages] = useState<string[]>([]),
    [detail, setDetail] = useState<Data['items'][number] | null>(null),
    [notice, setNotice] = useState('')

  // Local sample additions so preview mode is 100% interactive
  const [previewExtra, setPreviewExtra] = useState<Data['items']>([])
  const [previewDoneIds, setPreviewDoneIds] = useState<Set<string>>(new Set())
  // Preview only: boxes marked closed this session, and sample rows a later count replaced.
  const [previewClosedIds, setPreviewClosedIds] = useState<Set<string>>(new Set())
  const [previewReplaced, setPreviewReplaced] = useState<Set<string>>(new Set())

  // Quick Box Counting (Notebook Mode) state
  const boxInputRef = useRef<HTMLInputElement | null>(null)
  const amountInputRef = useRef<HTMLInputElement | null>(null)
  const [boxQuery, setBoxQuery] = useState('')
  const [remoteBoxMatches, setRemoteBoxMatches] = useState<BoxOption[]>([])
  const [selectedBox, setSelectedBox] = useState<BoxOption | null>(null)
  const [splitMode, setSplitMode] = useState(false)
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [entryFeedback, setEntryFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const { exit, logout } = usePortalExit(!!sample)
  const cursor = pages.at(-1)

  // Search boxes dynamically as Admin types Box No. (e.g. "67", "70B" or "Fatima")
  useEffect(() => {
    const trimmed = boxQuery.trim()
    if (!trimmed || sample?.boxes) return
    let cancelled = false
    const id = setTimeout(() => {
      void lookupActiveBoxes(trimmed)
        .then((res) => {
          if (!cancelled) {
            setRemoteBoxMatches(
              res.items.map((g) => ({
                id: g.id,
                displayCode: g.displayCode,
                donorName: g.donorName,
                donorMobile: g.donorMobile,
                holderName: g.holderName,
                collectorName: g.collectorName,
                area: g.address.area,
              })),
            )
          }
        })
        .catch(() => {
          if (!cancelled) setRemoteBoxMatches([])
        })
    }, 180)
    return () => {
      cancelled = true
      clearTimeout(id)
    }
  }, [boxQuery, sample])

  const boxMatches = useMemo(() => {
    const trimmed = boxQuery.trim()
    if (!trimmed) return []
    if (sample?.boxes) {
      const low = trimmed.toLowerCase()
      return sample.boxes
        .filter(
          (b) =>
            b.displayCode.toLowerCase().includes(low) ||
            b.donorName.toLowerCase().includes(low) ||
            b.area.toLowerCase().includes(low),
        )
        .slice(0, 8)
    }
    // "27" means box 27A or 27B: leave out donors who only have 27 in their mobile number.
    const typed = trimmed.toUpperCase()
    const byCode = /^\d{1,5}[A-Z]?$/.test(typed)
      ? remoteBoxMatches.filter(
          (b) => /^\d+/.exec(b.displayCode)?.[0] === typed || b.displayCode === typed,
        )
      : []
    return byCode.length ? byCode : remoteBoxMatches
  }, [boxQuery, sample, remoteBoxMatches])

  const query = useQuery({
    queryKey: [
      'collections',
      !!sample,
      month,
      state,
      cash,
      q,
      cursor,
      previewExtra,
      previewReplaced.size,
    ],
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: () => {
      if (!sample) return listCollections(month, state, cash, q, cursor)
      const combined = [...previewExtra, ...sample.items.filter((r) => !previewReplaced.has(r.id))]
      const rows = combined.filter(
        (r) =>
          r.month === month &&
          (!state || r.status === state) &&
          (!cash || r.cashStatus === cash) &&
          [r.donorName, r.receiptNo, r.displayCode].some((v) =>
            v?.toLowerCase().includes(q.toLowerCase()),
          ),
      )
      const start = Number(cursor || 0)
      return {
        user: sample.user,
        funds: sample.funds,
        items: rows.slice(start, start + 15),
        summary: {
          count: rows.length,
          totalAmount: rows.reduce((sum, r) => sum + r.totalAmount, 0),
        },
        nextCursor: start + 15 < rows.length ? String(start + 15) : null,
      }
    },
  })

  const pendingQuery = useQuery({
    queryKey: ['pending-boxes', !!sample, month, previewDoneIds.size, previewClosedIds.size],
    enabled: viewTab === 'pending',
    retry: false,
    queryFn: () => {
      if (sample?.pending) {
        return {
          month,
          items: sample.pending
            .filter((p) => !previewDoneIds.has(month + p.id))
            .map((p) =>
              previewClosedIds.has(month + p.id) ? { ...p, monthStatus: 'CLOSED' as const } : p,
            ),
        }
      }
      return listPendingBoxes(month)
    },
  })

  // Sadka is counted for every box; the other donation types open on demand.
  const activeFunds = (query.data?.funds ?? []).filter((f) => f.active)
  const mainFund = activeFunds.find((f) => f.code === 'SADQA') ?? activeFunds[0]
  const otherFunds = activeFunds.filter((f) => f !== mainFund)
  const countedFunds = splitMode ? activeFunds : mainFund ? [mainFund] : []
  const setAmount = (code: string, value: string) => setAmounts((now) => ({ ...now, [code]: value }))

  const pickBox = (box: BoxOption) => {
    setAmounts({})
    setSplitMode(false)
    setSelectedBox(box)
    setBoxQuery(box.displayCode)
    setRemoteBoxMatches([])
    setEntryFeedback(null)
    setTimeout(() => amountInputRef.current?.focus(), 40)
  }

  const handleQuickSave = async (status: 'COLLECTED' | 'EMPTY' | 'CLOSED') => {
    if (saving) return
    const targetBox = selectedBox
    if (!targetBox) {
      setEntryFeedback({
        type: 'error',
        text: t('Choose a box first. Type its number, like 67, or the donor name.'),
      })
      boxInputRef.current?.focus()
      return
    }

    const funds: { code: string; amount: number }[] = []
    if (status === 'COLLECTED') {
      for (const { code } of countedFunds) {
        const amount = Number(amounts[code] || 0)
        if (!Number.isSafeInteger(amount) || amount < 0) {
          setEntryFeedback({ type: 'error', text: t('Enter whole rupees for each amount.') })
          return
        }
        if (amount > 0) funds.push({ code, amount })
      }
      if (funds.length === 0) {
        setEntryFeedback({
          type: 'error',
          text: t('Enter the counted amount, or mark the box empty.'),
        })
        amountInputRef.current?.focus()
        return
      }
    }

    const total = funds.reduce((sum, f) => sum + f.amount, 0)
    setSaving(true)
    setEntryFeedback(null)

    try {
      if (sample) {
        const existing = [
          ...previewExtra,
          ...sample.items.filter((r) => !previewReplaced.has(r.id)),
        ].find((item) => item.month === month && item.displayCode === targetBox.displayCode)
        // Same rule as the backend: only a closed box can be recorded again, and only as counted or empty.
        if (existing && (existing.status !== 'CLOSED' || status === 'CLOSED')) {
          setEntryFeedback({
            type: 'error',
            text:
              existing.status === 'CLOSED'
                ? t('Box {code} is already marked closed for {month}.', {
                    code: targetBox.displayCode,
                    month: t.period(month),
                  })
                : t(
                    'Box {code} is already recorded for {month}. Pick an uncounted box from Pending boxes.',
                    { code: targetBox.displayCode, month: t.period(month) },
                  ),
          })
          return
        }
        if (existing) {
          setPreviewExtra((prev) => prev.filter((item) => item.id !== existing.id))
          setPreviewReplaced((prev) => new Set(prev).add(existing.id))
        }
        const receiptNo =
          status === 'COLLECTED' ? `RCP-${month.replace('-', '')}-${targetBox.displayCode}` : null
        const newEntry: Data['items'][number] = {
          id: 'preview-' + crypto.randomUUID(),
          displayCode: targetBox.displayCode,
          donorName: targetBox.donorName,
          donorMobile: targetBox.donorMobile,
          collectorName: targetBox.collectorName,
          status,
          receiptNo,
          month,
          totalAmount: total,
          collectedAt: new Date().toISOString(),
          funds,
          hasOpenIssue: false,
          cashStatus: status === 'COLLECTED' ? 'IN_HAND' : null,
        }
        setPreviewExtra((prev) => [newEntry, ...prev])
        if (status === 'CLOSED') setPreviewClosedIds((prev) => new Set(prev).add(month + targetBox.id))
        else setPreviewDoneIds((prev) => new Set(prev).add(month + targetBox.id))
        setEntryFeedback({ type: 'success', text: savedText(t, targetBox, status, total) })
      } else {
        const res = await recordBoxCollection({
          gallaId: targetBox.id,
          month,
          status,
          funds,
        })
        if (!res.ok) {
          setEntryFeedback({ type: 'error', text: t.message(res.message) })
          return
        }
        setEntryFeedback({
          type: 'success',
          text: savedText(t, targetBox, status, res.collection.totalAmount),
        })
        await query.refetch()
        await pendingQuery.refetch()
      }

      // Reset for next physical box
      setSelectedBox(null)
      setBoxQuery('')
      setSplitMode(false)
      setAmounts({})
      setTimeout(() => boxInputRef.current?.focus(), 60)
    } catch {
      setEntryFeedback({
        type: 'error',
        text: t('Could not confirm the entry. Check the register before retrying.'),
      })
    } finally {
      setSaving(false)
    }
  }

  if (exit) return exit
  if (query.isError)
    return (
      <main className="gate">
        <section className="panel form">
          <h1>{t('Collections unavailable')}</h1>
          <button className="solid" onClick={() => query.refetch()}>
            {t('Retry')}
          </button>
        </section>
      </main>
    )
  if (!query.data) return <DashboardLoader label="Loading collections…" />

  const { user, funds, items, summary, nextCursor } = query.data
  const latestMonth = sample ? undefined : initialMonth
  const pendingTerm = pendingSearch.trim().toLowerCase()
  const pendingShown = (pendingQuery.data?.items ?? []).filter(
    (p) =>
      !pendingTerm ||
      [p.displayCode, p.donorName, p.holderName, p.area].some((v) =>
        v.toLowerCase().includes(pendingTerm),
      ),
  )
  const liveTotal = countedFunds.reduce((sum, f) => sum + Number(amounts[f.code] || 0), 0)
  const refresh = () => {
    void query.refetch()
    if (viewTab === 'pending') void pendingQuery.refetch()
  }

  return (
    <PortalFrame user={user} preview={!!sample} logout={logout}>
      <main className="gallas-page counting-layout">
        {/* Monthly Box Counting (Notebook Mode) Quick Entry */}
        <section className="counting-card" aria-label={t('Count Sadka boxes')}>
          <div className="counting-head">
            <div>
              <h2>
                <BookOpen size={18} />
                {t('Count Sadka boxes')}
              </h2>
            </div>
            <div className="counting-options">
              {otherFunds.length > 0 && (
                <button
                  type="button"
                  className="split-toggle"
                  aria-controls="collection-fund-split"
                  aria-expanded={splitMode}
                  disabled={saving}
                  onClick={() => setSplitMode((v) => !v)}
                >
                  <span className="fund-check" aria-hidden="true">
                    {splitMode ? '✓' : '+'}
                  </span>{' '}
                  {otherFunds.length > 2
                    ? t('Include other donation types')
                    : t('Include {names}', {
                        names: otherFunds.map((f) => t.label(f.labels, f.code)).join(' & '),
                      })}
                </button>
              )}
              <label className="month-badge">
                <span>{t('Counting month')}</span>
                <input
                  type="month"
                  disabled={saving}
                  aria-label={t('Counting month')}
                  max={latestMonth}
                  value={month}
                  onChange={(e) => {
                    const next = e.target.value
                    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(next) && (!latestMonth || next <= latestMonth)) {
                      setSelectedBox(null)
                      setBoxQuery('')
                      setEntryFeedback(null)
                      setAmounts({})
                      setSplitMode(false)
                      setMonth(next)
                      setPages([])
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <form
            className="counting-form"
            onSubmit={(e) => {
              e.preventDefault()
              void handleQuickSave('COLLECTED')
            }}
          >
            <div className="counting-fields">
              <div className="box-finder">
                <label htmlFor="quick-box-input">{t('Box number or donor')}</label>
                <input
                  disabled={saving}
                  id="quick-box-input"
                  ref={boxInputRef}
                  type="search"
                  autoComplete="off"
                  placeholder={t('Search box number or donor name')}
                  value={boxQuery}
                  onChange={(e) => {
                    setRemoteBoxMatches([])
                    setEntryFeedback(null)
                    setBoxQuery(e.target.value)
                    setSelectedBox(null)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !selectedBox && boxMatches.length > 0) {
                      e.preventDefault()
                      if (boxMatches.length === 1) pickBox(boxMatches[0])
                    }
                  }}
                />
                {!selectedBox && boxMatches.length > 0 && (
                  <ul className="box-suggestions" role="listbox" aria-label={t('Matching boxes')}>
                    {boxMatches.map((b) => (
                      <li key={b.id}>
                        <button type="button" onClick={() => pickBox(b)}>
                          <strong>{b.displayCode}</strong>
                          <span>
                            {b.donorName} · {b.area}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {selectedBox && (
                  <div className="picked-box" aria-live="polite">
                    <b>{t('No. {code}', { code: selectedBox.displayCode })}</b>
                    <span>
                      {selectedBox.donorName} · {selectedBox.area}
                      {selectedBox.donorMobile ? ` · ${selectedBox.donorMobile}` : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* Sadka Amount */}
              <div className="fund-entry">
                <div className="fund-row" data-split={splitMode}>
                  <div className="amount-field">
                    <div className="amount-label-row">
                      <label htmlFor="quick-sadqa-amount">
                        {mainFund ? t.label(mainFund.labels, mainFund.code) : t('Amount')} (₹)
                      </label>
                    </div>
                    <input
                      disabled={!selectedBox || saving}
                      inputMode="numeric"
                      id="quick-sadqa-amount"
                      ref={amountInputRef}
                      type="number"
                      min={0}
                      step={1}
                      placeholder={t('e.g. 350')}
                      value={(mainFund && amounts[mainFund.code]) ?? ''}
                      onChange={(e) => mainFund && setAmount(mainFund.code, e.target.value)}
                    />
                  </div>
                  <div
                    id="collection-fund-split"
                    className="split-reveal"
                    data-open={splitMode}
                    inert={!splitMode}
                  >
                    <div className="split-clip">
                      <div className="split-inputs">
                        {otherFunds.map((f) => (
                          <label key={f.code}>
                            {t.label(f.labels, f.code)} (₹)
                            <input
                              disabled={!splitMode || !selectedBox || saving}
                              inputMode="numeric"
                              type="number"
                              min={0}
                              step={1}
                              placeholder="0"
                              value={amounts[f.code] ?? ''}
                              onChange={(e) => setAmount(f.code, e.target.value)}
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="counting-actions">
              <div className="count-total">
                <span>{t('Box total')}</span>
                <strong>{rupees(liveTotal)}</strong>
              </div>
              <button
                type="submit"
                className="solid save-btn"
                disabled={saving || !selectedBox || liveTotal <= 0}
              >
                {t(saving ? 'Saving…' : 'Save entry')}
              </button>
              <button
                type="button"
                disabled={saving || !selectedBox || liveTotal !== 0}
                onClick={() => void handleQuickSave('EMPTY')}
              >
                {t('Mark empty (₹0)')}
              </button>
              <button
                type="button"
                title={t('House or shop was locked. The box stays in Pending boxes for a revisit.')}
                disabled={saving || !selectedBox || liveTotal !== 0}
                onClick={() => void handleQuickSave('CLOSED')}
              >
                {t('Mark closed')}
              </button>
            </div>
          </form>

          {entryFeedback && (
            <div
              role="status"
              className={entryFeedback.type === 'success' ? 'count-banner ok' : 'count-banner err'}
            >
              <span>
                {entryFeedback.type === 'success' && <CheckCircle2 size={16} />}
                {entryFeedback.text}
              </span>
            </div>
          )}
        </section>

        <Done text={notice} />

        {/* View Switcher: Counted Register vs Pending boxes */}
        <div className="register-tabs">
          <button
            type="button"
            className={viewTab === 'register' ? 'solid' : ''}
            onClick={() => setViewTab('register')}
          >
            <ClipboardCheck size={16} />
            {t('Counting register')}
          </button>
          <button
            type="button"
            className={viewTab === 'pending' ? 'solid' : ''}
            onClick={() => setViewTab('pending')}
          >
            <Clock size={16} />
            {t('Pending boxes')}
            {pendingQuery.data ? ` (${pendingQuery.data.items.length})` : ''}
          </button>
        </div>

        {viewTab === 'register' ? (
          <section className="gallas-directory">
            <header>
              <h2>
                <ClipboardCheck />
                {t('Collection register')} · {t.period(month)}
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  setQ(input.trim())
                  setPages([])
                }}
              >
                <select
                  aria-label={t('Visit status')}
                  value={state}
                  onChange={(e) => {
                    setState(e.target.value)
                    setPages([])
                  }}
                >
                  <option value="">{t('All statuses')}</option>
                  {Object.entries(visitText).map(([key, text]) => (
                    <option key={key} value={key}>
                      {t(text)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t('Cash status')}
                  value={cash}
                  onChange={(e) => {
                    setCash(e.target.value)
                    setPages([])
                  }}
                >
                  <option value="">{t('All cash')}</option>
                  {Object.entries(cashText).map(([key, { text }]) => (
                    <option key={key} value={key}>
                      {t(text)}
                    </option>
                  ))}
                </select>
                <input
                  type="search"
                  maxLength={100}
                  aria-label={t('Search collections')}
                  placeholder={t('Galla, donor or receipt')}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button className="solid">
                  <Search size={16} />
                  {t('Search')}
                </button>
              </form>
            </header>
            <div aria-busy={query.isFetching}>
              <table>
                <thead>
                  <tr>
                    {['Galla', 'Donor', 'Recorded by', 'Visit status', 'Amount', 'Cash', 'Receipt'].map(
                      (label) => (
                        <th key={label}>{t(label)}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {items.map((r) => (
                    <tr key={r.id}>
                      <th scope="row">
                        <button
                          className="underline"
                          aria-label={t('View collection for {code}', { code: r.displayCode })}
                          onClick={() => setDetail(r)}
                        >
                          {r.displayCode}
                        </button>
                      </th>
                      <td data-label={t('Donor')}>{r.donorName}</td>
                      <td data-label={t('Recorded by')}>{r.collectorName ?? '—'}</td>
                      <td data-label={t('Visit status')}>
                        <span>{t(visitText[r.status])}</span>
                        {r.hasOpenIssue && ' · ' + t('Open issue')}
                      </td>
                      <td data-label={t('Amount')}>{rupees(r.totalAmount)}</td>
                      <td data-label={t('Cash')}>
                        {r.cashStatus ? (
                          <span className="pill" data-tone={cashText[r.cashStatus].tone}>
                            {t(cashText[r.cashStatus].text)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td data-label={t('Receipt')}>{r.receiptNo ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!items.length && <p>{t('No matching collections')}</p>}
            </div>
            <footer>
              <small role="status">
                {query.isFetching
                  ? t('Updating…')
                  : t('{n} visits · {amount} total · Page {page}', {
                      n: summary.count,
                      amount: rupees(summary.totalAmount),
                      page: pages.length + 1,
                    })}
              </small>
              <button
                disabled={!pages.length || query.isFetching}
                onClick={() => setPages(pages.slice(0, -1))}
              >
                {t('Previous')}
              </button>
              <button
                disabled={!nextCursor || query.isFetching}
                onClick={() => nextCursor && setPages([...pages, nextCursor])}
              >
                {t('Next')}
              </button>
            </footer>
          </section>
        ) : (
          <section className="gallas-directory">
            <header>
              <h2>
                <Clock />
                {t('Boxes to follow up in {month}', { month: t.period(month) })}
              </h2>
              <form onSubmit={(e) => e.preventDefault()}>
                <input
                  type="search"
                  maxLength={100}
                  aria-label={t('Search pending boxes')}
                  placeholder={t('Box, donor or area')}
                  value={pendingSearch}
                  onChange={(e) => setPendingSearch(e.target.value)}
                />
              </form>
            </header>
            <table>
              <thead>
                <tr>
                  {['Galla', 'Donor', 'Area', 'Status', 'Action'].map((h) => (
                    <th key={h}>{t(h)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pendingShown.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.displayCode}</th>
                    <td data-label={t('Donor')}>{p.donorName}</td>
                    <td data-label={t('Area')}>{p.area}</td>
                    <td data-label={t('Status')}>
                      {p.monthStatus === 'CLOSED' ? (
                        <span className="pill" data-tone="gold">
                          {t('Closed – revisit')}
                        </span>
                      ) : (
                        <span>{t('Pending')}</span>
                      )}
                    </td>
                    <td data-label={t('Action')} data-wide>
                      {p.canRecord ? (
                        <button
                          type="button"
                          className="solid"
                          style={{ padding: '6px 12px', fontSize: 12 }}
                          onClick={() => {
                            pickBox({
                              id: p.id,
                              displayCode: p.displayCode,
                              donorName: p.donorName,
                              donorMobile: p.donorMobile,
                              holderName: p.holderName,
                              collectorName: p.collectorName,
                              area: p.area,
                            })
                            window.scrollTo({ top: 0, behavior: 'smooth' })
                          }}
                        >
                          {t('Enter Amount')}
                        </button>
                      ) : (
                        (p.collectorName ?? '—')
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!pendingQuery.data && (
              <p role="status">
                {t(pendingQuery.isError ? 'Could not load pending boxes.' : 'Loading…')}
              </p>
            )}
            {pendingQuery.data && pendingQuery.data.items.length === 0 && (
              <p>{t('All active boxes have been counted for {month}!', { month: t.period(month) })}</p>
            )}
            {pendingQuery.data && pendingQuery.data.items.length > 0 && !pendingShown.length && (
              <p>{t('No pending boxes match “{text}”.', { text: pendingSearch.trim() })}</p>
            )}
          </section>
        )}
      </main>

      {detail && !sample && (
        <EntryDialog
          id={detail.id}
          title={detail.displayCode}
          close={() => setDetail(null)}
          saved={(text) => {
            setDetail(null)
            setNotice(text)
            refresh()
          }}
        />
      )}
      {detail && sample && (
        <Modal
          title={detail.displayCode}
          description={detail.donorName + ' · ' + t.period(detail.month)}
          close={() => setDetail(null)}
        >
          <div className="info">
            <p>
              {t('Recorded')} <b>{t.date(detail.collectedAt)}</b>
            </p>
            {detail.funds.map((f) => (
              <p key={f.code}>
                {fundName(funds, f.code, t)}
                <b>{rupees(f.amount)}</b>
              </p>
            ))}
            <p>
              {t('Total')}
              <b>{rupees(detail.totalAmount)}</b>
            </p>
          </div>
        </Modal>
      )}
    </PortalFrame>
  )
}
