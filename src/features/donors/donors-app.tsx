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
import { NoAccess } from '@/components/ui/states'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { useT } from '@/i18n/provider'
import type { T } from '@/i18n/translate'
import { downloadCsv } from '@/lib/csv'
import { can } from '@/lib/routes'
import { languages, type Sample, type Donor, type Filters, type Directory, type Result } from './model'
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
        String(d.number) === q ||
        sample.summaries[d.id]?.gallas.some((g) => g.displayCode.toLowerCase() === q)),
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

function exportPage(rows: Donor[], page: number, t: T) {
  downloadCsv('donors-page-' + page + '.csv', [
    [
      'Galla number',
      'Full name',
      'Mobile number',
      'Alternate mobile',
      'Language',
      'Active Gallas',
      'Registered',
      'Status',
    ].map((heading) => t(heading)),
    ...rows.map((d) => [
      d.number ?? '',
      d.name,
      d.mobile,
      d.altMobile ?? '',
      t(languages[d.preferredLanguage]),
      d.activeGallas,
      t.date(d.createdAt),
      t(d.status === 'ACTIVE' ? 'Active' : 'Inactive'),
    ]),
  ])
}

type Props = { sample: Sample | null; add: boolean; galla?: boolean }
export function DonorsApp({ sample: initial, add, galla = false }: Props) {
  const t = useT()
  const [sample, setSample] = useState(initial)
  const [change, setChange] = useState<Change | null>(null)
  const [notice, setNotice] = useState(
    galla
      ? t(
          'To add a Galla, search for the donor, open their row and press + Add Galla. For a new donor, use Add Donor: the form includes their Gallas.',
        )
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
  const [assignment, setAssignment] = useState<Donor | null>(null)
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
  if (result && !result.ok && result.denied && result.user)
    return (
      <PortalFrame logout={logout} user={result.user} preview={false}>
        <NoAccess />
      </PortalFrame>
    )
  if (!result?.ok)
    return (
      <main className="gate">
        <div className="panel form">
          <h1>{t(result?.denied ? 'Access restricted' : 'Donors unavailable')}</h1>
          <p role="alert">{t.message(result?.message ?? 'Check your connection and try again.')}</p>
          {!result?.denied && (
            <button className="solid" onClick={() => query.refetch()}>
              {t('Retry')}
            </button>
          )}
          <Link className="solid" href={sample ? '/?preview=1' : '/'}>
            {t('Back to Dashboard')}
          </Link>
          <button onClick={logout}>{t('Sign out')}</button>
        </div>
      </main>
    )
  const { user, items, nextCursor } = result.data
  const manages = can(user, 'MANAGE_DONORS')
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
              {t('Donor directory')}
            </h2>
            <div className="donor-buttons">
              <button
                className="directory-btn export"
                onClick={() => exportPage(rows, page, t)}
                disabled={!rows.length || busy}
                title={t('Download this page as CSV')}
                aria-label={t('Download this page as CSV')}
              >
                <Download size={16} />
                <span>{t('Export page')}</span>
              </button>
              {manages && (
                <button className="solid" onClick={() => setCreating(true)}>
                  <UserRoundPlus /> {t('Add Donor')}
                </button>
              )}
            </div>
          </div>
          <div className="donor-tools">
            <div className="directory-search">
              <Search size={17} />
              <input
                placeholder={t('Name, mobile or Galla number')}
                aria-label={t('Search donors')}
                autoComplete="off"
                maxLength={100}
                ref={searchInput}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  aria-label={t('Clear search')}
                  onClick={() => {
                    setSearch('')
                    searchInput.current?.focus()
                  }}
                >
                  <X size={17} />
                </button>
              )}
            </div>
            <div className="donor-filter" role="group" aria-label={t('Filter by status')}>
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
                  {t(name)}
                </button>
              ))}
            </div>
            <button
              className="directory-btn refresh"
              aria-label={t('Refresh donors')}
              title={t('Refresh donors')}
              disabled={busy}
              onClick={() => query.refetch()}
            >
              <RefreshCw size={16} className={busy ? 'animate-spin' : ''} />
            </button>
          </div>
          <div className="donor-mobile-sort">
            <label>
              {t('Sort this page')}{' '}
              <select
                aria-label={t('Sort this page')}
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
                <option value="">{t('Newest first')}</option>
                <option value="name+">{t('Name A–Z')}</option>
                <option value="name-">{t('Name Z–A')}</option>
                <option value="activeGallas-">{t('Most Gallas')}</option>
                <option value="createdAt+">{t('Oldest first')}</option>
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
                user={user}
                assign={(donor) => {
                  setAssignError('')
                  setAssignment(donor)
                }}
                manage={setChange}
                key={[page, status, version, limit].join('/')}
                rows={rows}
                sample={sample}
                sort={sort}
                change={setSort}
              />
            ) : (
              <div className="directory-empty">
                <SearchX size={34} />
                <h3>{t(q || status ? 'No matching donors' : 'No donors yet')}</h3>
                {q || status ? (
                  <button className="directory-btn" onClick={reset}>
                    {t('Clear filters')}
                  </button>
                ) : (
                  manages && (
                    <button className="solid" onClick={() => setCreating(true)}>
                      {t('Add your first donor')}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
          <footer className="directory-footer">
            <span role="status">
              {busy
                ? t('Updating…')
                : rows.length
                  ? t('Showing {from}–{to}', { from: start, to: start + rows.length - 1 })
                  : t('Nothing found.')}
              {sort ? ' · ' + t('Sorted on this page') : ''}
            </span>
            <label>
              {t('Rows per page')}
              <select
                aria-label={t('Rows per page')}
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
                aria-label={t('Previous page')}
                disabled={busy || page === 1}
                onClick={() => changePage(history.slice(0, -1))}
              >
                <ChevronLeft size={17} />
              </button>
              <span>{t('Page {page}', { page })}</span>
              <button
                className="directory-btn"
                aria-label={t('Next page')}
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
              t(
                change.mode === 'edit'
                  ? 'Saved changes to {name}.'
                  : change.mode === 'pin'
                    ? '{name} has a new temporary PIN.'
                    : updated.status === 'ACTIVE'
                      ? '{name} is active again.'
                      : '{name} is now inactive.',
                { name: updated.name },
              ),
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
              {t('Add Galla')}
            </>
          }
          description={assignment.name}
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
              setAssignBusy(true)
              setAssignError('')
              try {
                const d = assignment
                const { saved, error } = await saveBoxes(d, boxes, sample, user.id, t)
                if (saved.length) {
                  if (sample) {
                    const old = sample.summaries[d.id] ?? { lifetimeTotal: 0, gallas: [] }
                    setSample({
                      ...sample,
                      donors: sample.donors.map((item) =>
                        item.id === d.id
                          ? {
                              ...item,
                              number: item.number ?? parseInt(saved[0].displayCode),
                              activeGallas: item.activeGallas + saved.length,
                            }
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
                    t('Added {codes} to {name}.', {
                      codes: saved.map((b) => b.displayCode).join(', '),
                      name: d.name,
                    }) + (error ? ' ' + error : ''),
                  )
                }
                if (!error || saved.length) setAssignment(null)
                else setAssignError(error)
              } catch {
                setAssignError(t('Check the donor’s assigned Gallas before retrying.'))
              } finally {
                setAssignBusy(false)
              }
            }}
          >
            <fieldset disabled={assignBusy}>
              <BoxFields sample={sample} actor={user.id} donor={assignment} />
            </fieldset>
            {assignError && <p role="alert">{assignError}</p>}
            <div className="donor-buttons">
              <button
                type="button"
                className="directory-btn"
                disabled={assignBusy}
                onClick={() => setAssignment(null)}
              >
                {t('Cancel')}
              </button>
              <button className="solid" disabled={assignBusy}>
                {t(assignBusy ? 'Saving…' : 'Save Gallas')}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {creating && manages && (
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
