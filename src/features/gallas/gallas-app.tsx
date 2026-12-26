'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Box, ListChecks, PackagePlus, Search } from 'lucide-react'
import { Done, Feedback, LivePage, phone, useSubmit } from '@/components/ui/live-page'
import { useT } from '@/i18n/provider'
import { number } from '@/lib/format'
import { can } from '@/lib/routes'
import {
  assignGallas,
  loadGallas,
  type Galla,
  type GallaFilters,
  type GallaType,
  type Person,
} from './actions'
import { GallaDialog } from './galla-dialog'
import { RangeDialog } from './range-dialog'

export const gallaState = {
  ACTIVE: { text: 'Active', tone: 'good' },
  RETURNED: { text: 'Returned', tone: undefined },
  LOST: { text: 'Lost', tone: 'warn' },
  REPLACED: { text: 'Replaced', tone: 'gold' },
} as const

const start: Omit<GallaFilters, 'cursor'> = { q: '', area: '', collector: '', status: 'ACTIVE' }

export function GallasApp() {
  const t = useT()
  const router = useRouter()
  const client = useQueryClient()
  const [filters, setFilters] = useState(start)
  const [search, setSearch] = useState('')
  const [pages, setPages] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [open, setOpen] = useState<Galla | null>(null)
  const [range, setRange] = useState(false)
  const [notice, setNotice] = useState('')
  const cursor = pages.at(-1)
  const query = useQuery({
    queryKey: ['gallas', filters, cursor],
    queryFn: () => loadGallas({ ...filters, cursor }),
    placeholderData: keepPreviousData,
    retry: false,
  })

  function filter(change: Partial<typeof start>) {
    setFilters((now) => ({ ...now, ...change }))
    setPages([])
    setSelected([])
  }
  useEffect(() => {
    if (search.trim() === filters.q) return
    const timer = setTimeout(() => {
      setFilters((now) => ({ ...now, q: search.trim() }))
      setPages([])
      setSelected([])
    }, 300)
    return () => clearTimeout(timer)
  }, [search, filters.q])

  function changed(text: string) {
    setOpen(null)
    setRange(false)
    setSelected([])
    setNotice(text)
    void client.invalidateQueries({ queryKey: ['gallas'] })
  }

  return (
    <LivePage query={query} loading="Loading Gallas…">
      {({ user, items, nextCursor, summary, areas, types, collectors }) => {
        const all = can(user, 'VIEW_ALL')
        const assigns = can(user, 'ASSIGN_GALLAS')
        const pickable = assigns ? items.filter((g) => g.status === 'ACTIVE') : []
        const everyPicked = pickable.length > 0 && pickable.every((g) => selected.includes(g.id))
        return (
          <main className="work-page">
            <section className="stat-row" aria-label={t('Galla summary')}>
              <div className="stat-card">
                <span>{t(all ? 'Gallas in this list' : 'My Gallas')}</span>
                <strong>{number(summary.total)}</strong>
                <small>{t(all ? 'With the filters below' : 'Given to you to collect')}</small>
              </div>
              {all && (
                <div className="stat-card" data-tone={summary.unassigned ? 'warn' : undefined}>
                  <span>{t('Without a collector')}</span>
                  <strong>{number(summary.unassigned)}</strong>
                  <small>{t('Nobody collects these yet')}</small>
                </div>
              )}
              {all && (
                <div className="stat-card">
                  <span>{t('Collectors')}</span>
                  <strong>{number(collectors.length)}</strong>
                  <small>{t('Active staff who collect')}</small>
                </div>
              )}
            </section>

            <Done text={notice} />

            <section className="gallas-directory">
              <header>
                <h2>
                  <Box />
                  {t(all ? 'Gallas' : 'My Gallas')}
                </h2>
                <div className="toolbar">
                  <label className="toolbar-search">
                    <Search size={16} aria-hidden="true" />
                    <input
                      type="search"
                      maxLength={100}
                      aria-label={t('Search Gallas')}
                      placeholder={t('Code, donor or mobile')}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </label>
                  <select
                    aria-label={t('Area')}
                    value={filters.area}
                    onChange={(e) => filter({ area: e.target.value })}
                  >
                    <option value="">{t('All areas')}</option>
                    {areas.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                  {all && (
                    <>
                      <select
                        aria-label={t('Collector')}
                        value={filters.collector}
                        onChange={(e) => filter({ collector: e.target.value })}
                      >
                        <option value="">{t('All collectors')}</option>
                        <option value="none">{t('Without a collector')}</option>
                        {collectors.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={t('Status')}
                        value={filters.status}
                        onChange={(e) => filter({ status: e.target.value as GallaFilters['status'] })}
                      >
                        <option value="">{t('All statuses')}</option>
                        {Object.entries(gallaState).map(([key, state]) => (
                          <option key={key} value={key}>
                            {t(state.text)}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  {assigns && (
                    <button className="ghost" onClick={() => setRange(true)}>
                      <ListChecks size={16} /> {t('Assign by number')}
                    </button>
                  )}
                  {can(user, 'MANAGE_DONORS') && (
                    <button className="solid" onClick={() => router.push('/donors?galla=1')}>
                      <PackagePlus /> {t('Add Galla')}
                    </button>
                  )}
                </div>
              </header>
              {selected.length > 0 && (
                <AssignBar
                  key={selected.join()}
                  ids={selected}
                  collectors={collectors}
                  clear={() => setSelected([])}
                  saved={changed}
                />
              )}
              <div aria-busy={query.isFetching}>
                {items.length > 0 && (
                  <table>
                    <thead>
                      <tr>
                        {assigns && (
                          <th className="pick-cell">
                            <input
                              type="checkbox"
                              aria-label={t('Select this page')}
                              checked={everyPicked}
                              disabled={!pickable.length}
                              onChange={() => {
                                const ids = pickable.map((g) => g.id)
                                setSelected(
                                  everyPicked
                                    ? selected.filter((id) => !ids.includes(id))
                                    : [...new Set([...selected, ...ids])],
                                )
                              }}
                            />
                          </th>
                        )}
                        {['Galla', 'Donor', 'Type', 'Area', 'Collector', 'Status', 'Actions'].map(
                          (h) => (
                            <th key={h}>{t(h)}</th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((g) => (
                        <Row
                          key={g.id}
                          galla={g}
                          types={types}
                          pick={
                            assigns
                              ? {
                                  on: selected.includes(g.id),
                                  toggle: () =>
                                    setSelected(
                                      selected.includes(g.id)
                                        ? selected.filter((id) => id !== g.id)
                                        : [...selected, g.id],
                                    ),
                                }
                              : undefined
                          }
                          open={() => setOpen(g)}
                        />
                      ))}
                    </tbody>
                  </table>
                )}
                {!items.length && (
                  <p>
                    {t(
                      all
                        ? 'No Gallas match these filters.'
                        : 'No Galla is assigned to you yet. The Admin assigns them.',
                    )}
                  </p>
                )}
              </div>
              <footer>
                <small role="status">
                  {query.isFetching
                    ? t('Updating…')
                    : t('{n} Gallas · Page {page}', {
                        n: number(summary.total),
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

            {open && (
              <GallaDialog
                galla={open}
                user={user}
                types={types}
                collectors={collectors}
                close={() => setOpen(null)}
                changed={changed}
              />
            )}
            {range && (
              <RangeDialog collectors={collectors} close={() => setRange(false)} saved={changed} />
            )}
          </main>
        )
      }}
    </LivePage>
  )
}

export function typeName(types: GallaType[], code: string, t: ReturnType<typeof useT>) {
  const type = types.find((x) => x.code === code)
  return type ? t.label(type.labels, code) : code
}

function Row({
  galla: g,
  types,
  pick,
  open,
}: {
  galla: Galla
  types: GallaType[]
  pick?: { on: boolean; toggle: () => void }
  open: () => void
}) {
  const t = useT()
  const state = gallaState[g.status]
  return (
    <tr>
      {pick && (
        <td className="pick-cell">
          <input
            type="checkbox"
            aria-label={t('Select {code}', { code: g.displayCode })}
            checked={pick.on}
            disabled={g.status !== 'ACTIVE'}
            onChange={pick.toggle}
          />
        </td>
      )}
      <th scope="row">
        <button className="underline" onClick={open}>
          {g.displayCode}
        </button>
      </th>
      <td data-label={t('Donor')}>
        {g.donorName}
        <span className="cell-sub">{phone(g.donorMobile)}</span>
      </td>
      <td data-label={t('Type')}>{typeName(types, g.placeType, t)}</td>
      <td data-label={t('Area')}>{g.address.area}</td>
      <td data-label={t('Collector')}>
        {g.collectorName ??
          (g.status === 'ACTIVE' ? (
            <span className="pill" data-tone="warn">
              {t('Not assigned')}
            </span>
          ) : (
            '—'
          ))}
      </td>
      <td data-label={t('Status')}>
        <span className="pill" data-tone={state.tone}>
          {t(state.text)}
        </span>
      </td>
      <td data-label={t('Actions')} data-wide>
        <div className="row-actions">
          <button aria-label={t('Open {code}', { code: g.displayCode })} onClick={open}>
            {t('Details')}
          </button>
        </div>
      </td>
    </tr>
  )
}

function AssignBar({
  ids,
  collectors,
  clear,
  saved,
}: {
  ids: string[]
  collectors: Person[]
  clear: () => void
  saved: (text: string) => void
}) {
  const t = useT()
  const [to, setTo] = useState('')
  const { busy, error, run } = useSubmit()
  return (
    <div className="assign-bar">
      <strong>{t('{n} selected', { n: ids.length })}</strong>
      <select
        aria-label={t('Assign to')}
        value={to}
        disabled={busy}
        onChange={(e) => setTo(e.target.value)}
      >
        <option value="">{t('Choose a collector')}</option>
        {collectors.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
        <option value="none">{t('Take back (no collector)')}</option>
      </select>
      <button
        className="solid"
        disabled={busy || !to}
        onClick={() =>
          void run(
            () => assignGallas({ gallaIds: ids, collectorId: to === 'none' ? null : to }),
            ({ updatedCount }) => saved(assignedText(t, updatedCount, to, collectors)),
          )
        }
      >
        {t(busy ? 'Saving…' : 'Assign')}
      </button>
      <button className="ghost" disabled={busy} onClick={clear}>
        {t('Cancel')}
      </button>
      <Feedback text={error} />
    </div>
  )
}

export function assignedText(t: ReturnType<typeof useT>, n: number, to: string, collectors: Person[]) {
  const name = collectors.find((c) => c.id === to)?.name
  return name
    ? t('{n} Gallas are now with {name}.', { n, name })
    : t('{n} Gallas now have no collector.', { n })
}
