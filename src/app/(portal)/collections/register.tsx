'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { CheckCircle2, ClipboardCheck, Clock, Search, BookOpen } from 'lucide-react'
import { PortalFrame, usePortalExit } from '@/components/layout/portal'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { Modal } from '@/components/ui/dialog'
import { period, rupees, zone } from '@/lib/format'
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
}

function savedText(box: { displayCode: string; donorName: string }, status: 'COLLECTED' | 'EMPTY' | 'CLOSED', total: number) {
  const what = status === 'COLLECTED' ? rupees(total) : status === 'EMPTY' ? 'empty' : 'closed, visit again'
  return `Saved Box ${box.displayCode} (${box.donorName}) — ${what}.`
}

export function Register({
  initialMonth,
  initialTab = 'register',
  sample,
}: {
  initialMonth: string
  initialTab?: 'register' | 'pending'
  sample?: Pick<Data, 'items' | 'user'> & {
    boxes?: BoxOption[]
    pending?: PendingBox[]
  }
}) {
  const [month, setMonth] = useState(initialMonth),
    [viewTab, setViewTab] = useState<'register' | 'pending'>(initialTab),
    [state, setState] = useState(''),
    [input, setInput] = useState(''),
    [q, setQ] = useState(''),
    [pendingSearch, setPendingSearch] = useState('')
  const [pages, setPages] = useState<string[]>([]),
    [detail, setDetail] = useState<Data['items'][number] | null>(null)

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
  const [sadqaAmount, setSadqaAmount] = useState('')
  const [zakatAmount, setZakatAmount] = useState('')
  const [lillahAmount, setLillahAmount] = useState('')
  const [saving, setSaving] = useState(false)
  const [entryFeedback, setEntryFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const { exit, logout } = usePortalExit(!!sample)
  const cursor = pages.at(-1)

  // Search boxes dynamically as Admin types Box No. (e.g. "67" or "70/SHOP" or "Fatima")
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
    return remoteBoxMatches
  }, [boxQuery, sample, remoteBoxMatches])

  const query = useQuery({
    queryKey: ['collections', !!sample, month, state, q, cursor, previewExtra, previewReplaced.size],
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: () => {
      if (!sample) return listCollections(month, state, q, cursor)
      const combined = [...previewExtra, ...sample.items.filter((r) => !previewReplaced.has(r.id))]
      const rows = combined.filter(
        (r) =>
          r.month === month &&
          (!state || r.status === state) &&
          [r.donorName, r.receiptNo, r.displayCode].some((v) =>
            v?.toLowerCase().includes(q.toLowerCase()),
          ),
      )
      const start = Number(cursor || 0)
      return {
        user: sample.user,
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
            .map((p) => (previewClosedIds.has(month + p.id) ? { ...p, monthStatus: 'CLOSED' as const } : p)),
        }
      }
      return listPendingBoxes(month)
    },
  })

  const pickBox = (box: BoxOption) => {
    setSadqaAmount('')
    setZakatAmount('')
    setLillahAmount('')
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
        text: 'Select a Sadka Box first (type Box No. like 67 or donor name).',
      })
      boxInputRef.current?.focus()
      return
    }

    const funds: { code: string; amount: number }[] = []
    if (status === 'COLLECTED') {
      const s = Number(sadqaAmount || 0)
      const z = splitMode ? Number(zakatAmount || 0) : 0
      const l = splitMode ? Number(lillahAmount || 0) : 0
      if (![s, z, l].every((n) => Number.isSafeInteger(n) && n >= 0)) {
        setEntryFeedback({ type: 'error', text: 'Enter whole rupees for each amount.' })
        return
      }
      if (s > 0) funds.push({ code: 'SADQA', amount: Math.round(s) })
      if (z > 0) funds.push({ code: 'ZAKAT', amount: Math.round(z) })
      if (l > 0) funds.push({ code: 'LILLAH', amount: Math.round(l) })
      if (funds.length === 0) {
        setEntryFeedback({
          type: 'error',
          text: 'Enter the counted amount, or mark the box empty.',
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
        const existing = [...previewExtra, ...sample.items.filter((r) => !previewReplaced.has(r.id))].find(
          (item) => item.month === month && item.displayCode === targetBox.displayCode,
        )
        // Same rule as the backend: only a closed box can be recorded again, and only as counted or empty.
        if (existing && (existing.status !== 'CLOSED' || status === 'CLOSED')) {
          setEntryFeedback({
            type: 'error',
            text:
              existing.status === 'CLOSED'
                ? `Box ${targetBox.displayCode} is already marked closed for ${period(month)}.`
                : `Box ${targetBox.displayCode} is already recorded for ${period(month)}. Pick an uncounted box from Pending boxes.`,
          })
          return
        }
        if (existing) {
          setPreviewExtra((prev) => prev.filter((item) => item.id !== existing.id))
          setPreviewReplaced((prev) => new Set(prev).add(existing.id))
        }
        const receiptNo =
          status === 'COLLECTED'
            ? `RCP-${month.replace('-', '')}-${targetBox.displayCode.replace('/', '-')}`
            : null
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
        }
        setPreviewExtra((prev) => [newEntry, ...prev])
        if (status === 'CLOSED') setPreviewClosedIds((prev) => new Set(prev).add(month + targetBox.id))
        else setPreviewDoneIds((prev) => new Set(prev).add(month + targetBox.id))
        setEntryFeedback({ type: 'success', text: savedText(targetBox, status, total) })
      } else {
        const res = await recordBoxCollection({
          gallaId: targetBox.id,
          month,
          status,
          funds,
        })
        if (!res.ok) {
          setEntryFeedback({ type: 'error', text: res.message })
          return
        }
        setEntryFeedback({
          type: 'success',
          text: savedText(targetBox, status, res.collection.totalAmount),
        })
        await query.refetch()
        await pendingQuery.refetch()
      }

      // Reset for next physical box
      setSelectedBox(null)
      setBoxQuery('')
      setSplitMode(false)
      setSadqaAmount('')
      setZakatAmount('')
      setLillahAmount('')
      setTimeout(() => boxInputRef.current?.focus(), 60)
    } catch {
      setEntryFeedback({
        type: 'error',
        text: 'Could not confirm the entry. Check the register before retrying.',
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
          <h1>Collections unavailable</h1>
          <button className="solid" onClick={() => query.refetch()}>
            Retry
          </button>
        </section>
      </main>
    )
  if (!query.data) return <DashboardLoader label="Loading collections…" />

  const { user, items, summary, nextCursor } = query.data
  const pendingTerm = pendingSearch.trim().toLowerCase()
  const pendingShown = (pendingQuery.data?.items ?? []).filter(
    (p) =>
      !pendingTerm ||
      [p.displayCode, p.donorName, p.holderName, p.area].some((v) =>
        v.toLowerCase().includes(pendingTerm),
      ),
  )
  const liveTotal =
    Number(sadqaAmount || 0) + (splitMode ? Number(zakatAmount || 0) + Number(lillahAmount || 0) : 0)

  return (
    <PortalFrame user={user} preview={!!sample} logout={logout}>
      <main className="gallas-page counting-layout">
        {/* Monthly Box Counting (Notebook Mode) Quick Entry */}
        <section className="counting-card" aria-label="Monthly box counting entry">
          <div className="counting-head">
            <div>
              <h2>
                <BookOpen size={18} />
                Count Sadka boxes
              </h2>
            </div>
            <div className="counting-options">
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
                Include Zakat &amp; Lillah
              </button>
              <label className="month-badge">
                <span>Counting Month</span>
                <input
                  type="month"
                  disabled={saving}
                  aria-label="Counting month"
                  value={month}
                  onChange={(e) => {
                    if (e.target.value) {
                      setSelectedBox(null)
                      setBoxQuery('')
                      setEntryFeedback(null)
                      setSadqaAmount('')
                      setSplitMode(false)
                      setZakatAmount('')
                      setLillahAmount('')
                      setMonth(e.target.value)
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
                <label htmlFor="quick-box-input">Box number or donor</label>
                <input
                  disabled={saving}
                  id="quick-box-input"
                  ref={boxInputRef}
                  type="search"
                  autoComplete="off"
                  placeholder="Search box number or donor name"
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
                  <ul className="box-suggestions" role="listbox" aria-label="Matching Sadka boxes">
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
                    <b>No. {selectedBox.displayCode}</b>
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
                      <label htmlFor="quick-sadqa-amount">Sadka (₹)</label>
                    </div>
                    <input
                      disabled={!selectedBox || saving}
                      inputMode="numeric"
                      id="quick-sadqa-amount"
                      ref={amountInputRef}
                      type="number"
                      min={0}
                      step={1}
                      placeholder="e.g. 350"
                      value={sadqaAmount}
                      onChange={(e) => setSadqaAmount(e.target.value)}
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
                        <label>
                          Zakat (₹)
                          <input
                            disabled={!splitMode || !selectedBox || saving}
                            type="number"
                            min={0}
                            placeholder="0"
                            aria-label="Zakat amount"
                            value={zakatAmount}
                            onChange={(e) => setZakatAmount(e.target.value)}
                          />
                        </label>
                        <label>
                          Lillah (₹)
                          <input
                            disabled={!splitMode || !selectedBox || saving}
                            type="number"
                            min={0}
                            placeholder="0"
                            aria-label="Lillah amount"
                            value={lillahAmount}
                            onChange={(e) => setLillahAmount(e.target.value)}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="counting-actions">
              <div className="count-total">
                <span>Box total</span>
                <strong>{rupees(liveTotal)}</strong>
              </div>
              <button
                type="submit"
                className="solid save-btn"
                disabled={saving || !selectedBox || liveTotal <= 0}
              >
                {saving ? 'Saving…' : 'Save entry'}
              </button>
              <button
                type="button"
                disabled={saving || !selectedBox || liveTotal !== 0}
                onClick={() => void handleQuickSave('EMPTY')}
              >
                Mark empty (₹0)
              </button>
              <button
                type="button"
                title="House or shop was locked. The box stays in Pending boxes for a revisit."
                disabled={saving || !selectedBox || liveTotal !== 0}
                onClick={() => void handleQuickSave('CLOSED')}
              >
                Mark closed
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

        {/* View Switcher: Counted Register vs Pending boxes */}
        <div className="register-tabs">
          <button
            type="button"
            className={viewTab === 'register' ? 'solid' : ''}
            onClick={() => setViewTab('register')}
          >
            <ClipboardCheck size={16} />
            Counting register
          </button>
          <button
            type="button"
            className={viewTab === 'pending' ? 'solid' : ''}
            onClick={() => setViewTab('pending')}
          >
            <Clock size={16} />
            Pending boxes
            {pendingQuery.data ? ` (${pendingQuery.data.items.length})` : ''}
          </button>
        </div>

        {viewTab === 'register' ? (
          <section className="gallas-directory">
            <header>
              <h2>
                <ClipboardCheck />
                Collection register · {period(month)}
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  setQ(input.trim())
                  setPages([])
                }}
              >
                <select
                  aria-label="Collection status"
                  value={state}
                  onChange={(e) => {
                    setState(e.target.value)
                    setPages([])
                  }}
                >
                  <option value="">All statuses</option>
                  {['Collected', 'Empty', 'Closed'].map((v) => (
                    <option key={v} value={v.toUpperCase()}>
                      {v}
                    </option>
                  ))}
                </select>
                <input
                  type="search"
                  maxLength={100}
                  aria-label="Search collections"
                  placeholder="Galla, donor or receipt"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                />
                <button className="solid">
                  <Search size={16} />
                  Search
                </button>
              </form>
            </header>
            <div aria-busy={query.isFetching}>
              <table>
                <thead>
                  <tr>
                    {['Galla', 'Donor', 'Recorded by', 'Visit status', 'Amount', 'Receipt'].map(
                      (label) => (
                        <th key={label}>{label}</th>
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
                          aria-label={'View collection for ' + r.displayCode}
                          onClick={() => setDetail(r)}
                        >
                          {r.displayCode}
                        </button>
                      </th>
                      <td data-label="Donor">{r.donorName}</td>
                      <td data-label="Recorded by">{r.collectorName ?? '—'}</td>
                      <td data-label="Visit status">
                        <span>{r.status.toLowerCase()}</span>
                        {r.hasOpenIssue && ' · Open issue'}
                      </td>
                      <td data-label="Amount">{rupees(r.totalAmount)}</td>
                      <td data-label="Receipt">{r.receiptNo ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!items.length && <p>No matching collections</p>}
            </div>
            <footer>
              <small role="status">
                {query.isFetching
                  ? 'Updating…'
                  : summary.count +
                    ' visits · ' +
                    rupees(summary.totalAmount) +
                    ' total · Page ' +
                    (pages.length + 1)}
              </small>
              <button
                disabled={!pages.length || query.isFetching}
                onClick={() => setPages(pages.slice(0, -1))}
              >
                Previous
              </button>
              <button
                disabled={!nextCursor || query.isFetching}
                onClick={() => nextCursor && setPages([...pages, nextCursor])}
              >
                Next
              </button>
            </footer>
          </section>
        ) : (
          <section className="gallas-directory">
            <header>
              <h2>
                <Clock />
                Boxes to follow up in {period(month)}
              </h2>
              <form onSubmit={(e) => e.preventDefault()}>
                <input
                  type="search"
                  maxLength={100}
                  aria-label="Search pending boxes"
                  placeholder="Box, donor or area"
                  value={pendingSearch}
                  onChange={(e) => setPendingSearch(e.target.value)}
                />
              </form>
            </header>
            <table>
              <thead>
                <tr>
                  {['Galla', 'Donor', 'Area', 'Status', 'Action'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pendingShown.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.displayCode}</th>
                    <td data-label="Donor">{p.donorName}</td>
                    <td data-label="Area">{p.area}</td>
                    <td data-label="Status">
                      {p.monthStatus === 'CLOSED' ? (
                        <span className="pill" data-tone="gold">Closed – revisit</span>
                      ) : (
                        <span>pending</span>
                      )}
                    </td>
                    <td data-label="Action">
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
                        Enter Amount
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pendingQuery.data && pendingQuery.data.items.length === 0 && (
              <p>All active boxes have been counted for {period(month)}!</p>
            )}
            {pendingQuery.data && pendingQuery.data.items.length > 0 && !pendingShown.length && (
              <p>No pending boxes match “{pendingSearch.trim()}”.</p>
            )}
          </section>
        )}
      </main>

      {detail && (
        <Modal
          title={detail.displayCode}
          description={detail.donorName + ' · ' + period(detail.month)}
          close={() => setDetail(null)}
        >
          <div className="info">
            <p>
              Recorded{' '}
              <b>{new Date(detail.collectedAt).toLocaleDateString('en-IN', { timeZone: zone })}</b>
            </p>
            {detail.funds.map((f) => (
              <p key={f.code}>
                {f.code}
                <b>{rupees(f.amount)}</b>
              </p>
            ))}
            <p>
              Total<b>{rupees(detail.totalAmount)}</b>
            </p>
          </div>
        </Modal>
      )}
    </PortalFrame>
  )
}
