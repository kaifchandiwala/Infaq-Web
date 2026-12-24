'use client'
import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useQuery, keepPreviousData } from '@tanstack/react-query'
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Download,
  UserRoundPlus,
  Users,
  RefreshCw,
  SearchX,
  PackagePlus,
} from 'lucide-react'
import { PortalFrame, usePortalExit } from '@/components/layout/portal'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import {
  languages,
  joined,
  type Sample,
  type Donor,
  type Filters,
  type Directory,
  type Result,
} from './model'
import { listDonors } from './actions'
import { DonorRows, sortedPage, type Sort } from './rows'
import { DonorChange, type Change } from './donor-change'
import { BoxFields, saveBoxes, type Box } from './box-fields'
import { readBoxes } from './box-input'
import { Modal } from '@/components/ui/dialog'
import { AddDonor } from './add-donor'

function samplePage(sample: Sample, filters: Filters): Result<Directory> {
  const q = filters.q.toLowerCase()
  const start = Number(filters.cursor ?? 0)
  const filtered = sample.donors.filter(
    (d) =>
      (!filters.status || filters.status === d.status) &&
      (d.name.toLowerCase().includes(q) ||
        d.mobile.includes(q) ||
        d.altMobile?.includes(q) ||
        sample.summaries[d.id]?.gallas.some((g) => g.displayCode.split('/')[0] === q)),
  )
  const end = start + filters.limit
  return {
    ok: true,
    data: {
      user: sample.user,
      items: filtered.slice(start, end),
      nextCursor: end < filtered.length ? String(end) : null,
    },
  }
}

function exportPage(rows: Donor[], page: number) {
  const cells = [
    [
      'Donor ID',
      'Full name',
      'Mobile',
      'Alternate mobile',
      'Language',
      'Active Gallas',
      'Registered',
      'Status',
    ],
    ...rows.map((d) => [
      d.id,
      d.name,
      d.mobile,
      d.altMobile ?? '',
      languages[d.preferredLanguage],
      String(d.activeGallas),
      joined(d.createdAt),
      d.status,
    ]),
  ]
  const csv = cells
    .map((row) =>
      row
        .map((raw) => {
          const safe = /^[\s]*[=+@-]/.test(raw) ? "'" + raw : raw
          return '"' + safe.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'donors-page-' + page + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

type Props = { sample: Sample | null; add: boolean; galla?: boolean }
export function DonorsApp({ sample: initial, add, galla = false }: Props) {
  const [sample, setSample] = useState(initial)
  const [change, setChange] = useState<Change | null>(null)
  const [notice, setNotice] = useState(
    galla
      ? 'To add a Galla, search for the donor, open their row and press + Add Galla. For a new donor, use Add Donor: the form includes their Gallas.'
      : '',
  )
  useEffect(() => {
    if (galla) window.history.replaceState(null, '', initial ? '/donors?preview=1' : '/donors')
  }, [galla, initial])
  const searchFocused = useRef(false)
  useEffect(() => {
    // The search box appears only after the first load, so focus it once it exists.
    if (!galla || searchFocused.current || !searchInput.current) return
    searchInput.current.focus()
    searchFocused.current = true
  })
  const [creating, setCreating] = useState(add)
  const [createdBoxes, setCreatedBoxes] = useState<Box[]>([])
  const [assignment, setAssignment] = useState<{ donor: Donor; number?: string } | null>(null)
  const [assignBusy, setAssignBusy] = useState(false)
  const [assignError, setAssignError] = useState('')
  const [created, setCreated] = useState<Donor | null>(null)
  const [version, setVersion] = useState(0)
  const [search, setSearch] = useState('')
  const [q, setQuery] = useState('')
  const [status, setStatus] = useState<Filters['status']>()
  const [limit, setLimit] = useState(10)
  const [history, setHistory] = useState<string[]>([])
  const [sort, setSort] = useState<Sort | null>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const { logout, exit } = usePortalExit(!!sample)
  useEffect(() => {
    if (search.trim() === q) return
    const timer = setTimeout(() => {
      setQuery(search.trim())
      setHistory([])
    }, 250)
    return () => clearTimeout(timer)
  }, [search, q])
  const filters = { q, status, limit, cursor: history.at(-1) }
  const query = useQuery({
    queryKey: ['donors', !!sample, filters, version],
    queryFn: () => (sample ? samplePage(sample, filters) : listDonors(filters)),
    placeholderData: keepPreviousData,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: !sample && !creating,
    enabled: !exit,
  })
  const result = query.isError ? undefined : query.data
  if (exit) return exit
  if (!result && query.isPending) return <DashboardLoader label="Loading donors…" />
  if (!result?.ok)
    return (
      <main className="gate">
        <div className="panel form">
          <h1>{result?.denied ? 'Access restricted' : 'Donors unavailable'}</h1>
          <p role="alert">{result?.message ?? 'Connection interrupted. Please try again.'}</p>
          {!result?.denied && (
            <button className="solid" onClick={() => query.refetch()}>
              Retry
            </button>
          )}
          <Link className="solid" href={sample ? '/?preview=1' : '/'}>
            Back to Dashboard
          </Link>
          <button onClick={logout}>Sign out</button>
        </div>
      </main>
    )
  const { user, items, nextCursor } = result.data
  const rows = sortedPage(items, sort)
  const page = history.length + 1
  const start = (page - 1) * limit + 1
  const busy = query.isFetching || q !== search.trim()
  const reset = () => {
    setHistory([])
    setSearch('')
    setQuery('')
    setStatus(undefined)
    setSort(null)
  }
  function changePage(cursors: string[]) {
    setHistory(cursors)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  function close() {
    setCreating(false)
    if (add) window.history.replaceState(null, '', sample ? '/donors?preview=1' : '/donors')
    if (created) {
      if (sample)
        setSample({
          ...sample,
          donors: [created, ...sample.donors],
          summaries: { ...sample.summaries, [created.id]: { lifetimeTotal: 0, gallas: createdBoxes } },
        })
      reset()
      setVersion((n) => n + 1)
      setCreated(null)
    }
  }
  return (
    <PortalFrame logout={logout} user={user} preview={!!sample}>
      <main className="donors-page">
        <section className="panel directory" aria-labelledby="directory-title">
          <div className="directory-top">
            <h2 id="directory-title">
              <span>
                <Users size={20} />
              </span>
              Donor directory
            </h2>
            <div className="donor-buttons">
              <button
                className="directory-btn export"
                onClick={() => exportPage(rows, page)}
                disabled={!rows.length || busy}
                title="Download this page as CSV"
                aria-label="Export page as CSV"
              >
                <Download size={16} />
                <span>Export page</span>
              </button>
              <button className="solid" onClick={() => setCreating(true)}>
                <UserRoundPlus /> Add Donor
              </button>
            </div>
          </div>
          <div className="donor-tools">
            <div className="directory-search">
              <Search size={17} />
              <input
                placeholder="Name, mobile or Galla number"
                aria-label="Search donors"
                autoComplete="off"
                maxLength={100}
                ref={searchInput}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch('')
                    searchInput.current?.focus()
                  }}
                >
                  <X size={17} />
                </button>
              )}
            </div>
            <div className="donor-filter" role="group" aria-label="Filter by status">
              {(
                [
                  ['All donors', undefined],
                  ['Active', 'ACTIVE'],
                  ['Inactive', 'INACTIVE'],
                ] as const
              ).map(([name, value]) => (
                <button
                  key={name}
                  aria-pressed={status === value}
                  onClick={() => {
                    setStatus(value)
                    setHistory([])
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <button
              className="directory-btn refresh"
              aria-label="Refresh donors"
              title="Refresh donors"
              disabled={busy}
              onClick={() => query.refetch()}
            >
              <RefreshCw size={16} className={busy ? 'animate-spin' : ''} />
            </button>
          </div>
          <div className="donor-mobile-sort">
            <label>
              Sort this page{' '}
              <select
                aria-label="Sort this page"
                value={sort ? sort.key + (sort.ascending ? '+' : '-') : ''}
                onChange={(e) => {
                  const value = e.target.value
                  setSort(
                    value
                      ? { key: value.slice(0, -1) as Sort['key'], ascending: value.endsWith('+') }
                      : null,
                  )
                }}
              >
                <option value="">Newest first</option>
                <option value="name+">Name A–Z</option>
                <option value="name-">Name Z–A</option>
                <option value="activeGallas-">Most Gallas</option>
                <option value="createdAt+">Oldest first</option>
              </select>
            </label>
          </div>
          {notice && (
            <p role="status" className="change-notice">
              {notice}
            </p>
          )}
          <div className="directory-content" aria-busy={busy}>
            {rows.length ? (
              <DonorRows
                assign={(donor, number) => {
                  setAssignError('')
                  setAssignment({ donor, number })
                }}
                manage={setChange}
                key={[page, status, version, limit].join('/')}
                rows={rows}
                sample={sample}
                actor={user.id}
                sort={sort}
                change={setSort}
              />
            ) : (
              <div className="directory-empty">
                <SearchX size={34} />
                <h3>{q || status ? 'No matching donors' : 'No donors yet'}</h3>
                {q || status ? (
                  <button className="directory-btn" onClick={reset}>
                    Clear filters
                  </button>
                ) : (
                  <button className="solid" onClick={() => setCreating(true)}>
                    Add your first donor
                  </button>
                )}
              </div>
            )}
          </div>
          <footer className="directory-footer">
            <span role="status">
              {busy
                ? 'Updating…'
                : rows.length
                  ? 'Showing ' + start + '–' + (start + rows.length - 1)
                  : '0 results'}
              {sort ? ' · Sorted on this page' : ''}
            </span>
            <label>
              Rows per page
              <select
                aria-label="Rows per page"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value))
                  changePage([])
                }}
              >
                {[10, 20, 50].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <div className="donor-pagination">
              <button
                className="directory-btn"
                aria-label="Previous page"
                disabled={busy || page === 1}
                onClick={() => changePage(history.slice(0, -1))}
              >
                <ChevronLeft size={17} />
              </button>
              <span>Page {page}</span>
              <button
                className="directory-btn"
                aria-label="Next page"
                disabled={busy || !nextCursor}
                onClick={() => {
                  if (nextCursor) changePage([...history, nextCursor])
                }}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </footer>
        </section>
      </main>
      {change && (
        <DonorChange
          change={change}
          actor={user.id}
          preview={!!sample}
          close={() => setChange(null)}
          saved={(updated) => {
            if (sample)
              setSample({
                ...sample,
                donors: sample.donors.map((d) => (d.id === updated.id ? updated : d)),
              })
            setNotice(
              change.mode === 'edit'
                ? 'Saved changes to ' + updated.name + '.'
                : updated.name + (updated.status === 'ACTIVE' ? ' is active again.' : ' is now inactive.'),
            )
            setChange(null)
            setHistory([])
            setVersion((v) => v + 1)
          }}
        />
      )}
      {assignment && (
        <Modal
          className="add-donor-modal"
          title={
            <>
              <span>
                <PackagePlus size={22} />
              </span>
              Add Galla
            </>
          }
          description={assignment.donor.name}
          close={() => {
            if (!assignBusy) setAssignment(null)
          }}
        >
          <form
            className="donor-form"
            onSubmit={async (e) => {
              e.preventDefault()
              if (assignBusy) return
              const boxes = readBoxes(new FormData(e.currentTarget))
              if (new Set(boxes.map((b) => b.placeType)).size !== boxes.length) {
                setAssignError('Choose a different type for each Galla.')
                return
              }
              setAssignBusy(true)
              setAssignError('')
              try {
                const d = assignment.donor
                const { saved, error } = await saveBoxes(d, boxes, sample, user.id)
                if (saved.length) {
                  if (sample) {
                    const old = sample.summaries[d.id] ?? { lifetimeTotal: 0, gallas: [] }
                    setSample({
                      ...sample,
                      donors: sample.donors.map((item) =>
                        item.id === d.id
                          ? { ...item, activeGallas: item.activeGallas + saved.length }
                          : item,
                      ),
                      summaries: {
                        ...sample.summaries,
                        [d.id]: { ...old, gallas: [...old.gallas, ...saved] },
                      },
                    })
                  }
                  setVersion((v) => v + 1)
                  setNotice(
                    'Added ' +
                      saved.map((b) => b.displayCode).join(', ') +
                      ' to ' +
                      d.name +
                      '. ' +
                      error,
                  )
                }
                if (!error || saved.length) setAssignment(null)
                else setAssignError(error)
              } finally {
                setAssignBusy(false)
              }
            }}
          >
            <fieldset disabled={assignBusy}>
              <BoxFields preview={!!sample} actor={user.id} number={assignment.number} />
            </fieldset>
            {assignError && <p role="alert">{assignError}</p>}
            <div className="donor-buttons">
              <button
                type="button"
                className="directory-btn"
                disabled={assignBusy}
                onClick={() => setAssignment(null)}
              >
                Cancel
              </button>
              <button className="solid" disabled={assignBusy}>
                {assignBusy ? 'Saving…' : 'Save Gallas'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {creating && (
        <AddDonor
          actor={user.id}
          added={(donor, boxes) => {
            setCreated(donor)
            setCreatedBoxes(boxes)
          }}
          sample={sample}
          close={close}
        />
      )}
    </PortalFrame>
  )
}
