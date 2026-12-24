'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Users, Coins, RefreshCw } from 'lucide-react'
import { period, rupees, shift } from '@/lib/format'
import { Modal } from '@/components/ui/dialog'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { PortalFrame, usePortalExit } from '@/components/layout/portal'
import { Banner } from '@/components/layout/header'
import { dashboard, trendReport } from './actions'
import { type Personal, type Collector } from './model'
import { Progress, Stats, Shortcuts, indicators, attention, type Detail } from './summary'
import { Collectors, CollectorInfo } from './operations'
import { useDashboardMotion } from './use-dashboard-motion'
import { Trends, Funds } from './charts'
import { Range, MonthPicker, SearchPanel } from './controls'

type Props = { initialMonth: string; preview: boolean }
function Worklist({ data: d }: { data: Personal }) {
  return (
    <>
      <section className="panel info">
        <h2>My collections</h2>
        <p>
          Total collected<b>{rupees(d.total)}</b>
        </p>
        <p>
          Verified cash<b>{rupees(d.verified)}</b>
        </p>
        <p>
          Outstanding<b>{rupees(d.outstanding)}</b>
        </p>
      </section>
      <section className="panel info">
        <h2>My visits</h2>
        {d.visits.length ? (
          d.visits.map((v) => (
            <p key={v.displayCode}>
              {v.displayCode} · {v.area}
              <b>{v.monthStatus === 'CLOSED' ? 'Closed · revisit' : 'Pending'}</b>
            </p>
          ))
        ) : (
          <p>No outstanding visits for this month.</p>
        )}
      </section>
      <Shortcuts personal />
    </>
  )
}
type Popup = 'month' | 'alerts' | 'search' | 'custom' | Detail | Collector | null
export function DashboardApp({ initialMonth, preview }: Props) {
  const cache = useQueryClient()
  const previous = cache.getQueryData<{
    month: string
    filter: string
    custom: { from: string; to: string }
  }>(['dashboard-selection', preview])
  const [requestedMonth, setMonth] = useState(previous?.month ?? (preview ? '2026-12' : initialMonth))
  const [filter, setFilter] = useState(previous?.filter ?? '6')
  const [custom, setCustom] = useState(
    previous?.custom ?? { from: shift(initialMonth, -5), to: initialMonth },
  )
  useEffect(() => {
    cache.setQueryData(['dashboard-selection', preview], { month: requestedMonth, filter, custom })
  }, [cache, preview, requestedMonth, filter, custom])
  const [popup, setPopup] = useState<Popup>(null)
  const { logout, exit } = usePortalExit(preview)
  const query = useQuery({
    queryKey: ['dashboard', preview, requestedMonth],
    queryFn: async () => ({
      month: requestedMonth,
      view: await dashboard({ preview, month: requestedMonth }),
    }),
    placeholderData: (last, previous) => (previous?.queryKey[1] === preview ? last : undefined),
    staleTime: 0,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: !preview,
    refetchInterval: preview ? false : 180000,
    enabled: !exit,
  })
  // Keep the period label and the numbers together until the new month is ready.
  const month = query.data?.month ?? requestedMonth
  const current = query.data?.view
  const overview = current?.kind === 'overview' ? current : undefined
  const { from, to } =
    filter === 'custom'
      ? custom
      : {
          from: filter === 'year' ? month.slice(0, 4) + '-01' : shift(month, 1 - Number(filter)),
          to: month,
        }
  const outside = filter === 'custom' && (from < shift(month, -11) || to > month)
  const userId = overview?.user.id
  const localTrend = overview?.data.trend?.filter((p) => p.month >= from && p.month <= to) ?? null
  const report = useQuery({
    queryKey: ['trend', preview, userId, from, to],
    queryFn: () => trendReport({ preview, userId, from, to }),
    enabled: !!userId && outside && !exit,
    initialData: outside ? undefined : localTrend,
    placeholderData: (last, previous) =>
      previous?.queryKey[1] === preview && previous.queryKey[2] === userId && Array.isArray(last)
        ? last
        : undefined,
    gcTime: Infinity,
    retry: false,
    refetchInterval: preview ? false : 180000,
  })
  const trend = outside ? (report.data ?? null) : localTrend
  const view = current
  const dashboardRef = useDashboardMotion(
    view,
    month,
    query.isPlaceholderData || (outside && (report.isPlaceholderData || report.isPending))
      ? null
      : [filter, from, to].join('/'),
  )
  if (exit) return exit
  if (query.isError || view?.kind === 'error')
    return (
      <div className="gate">
        <div className="panel form">
          <h2>Dashboard unavailable</h2>
          <p role="alert">{view?.kind === 'error' ? view.message : 'Connection interrupted.'}</p>
          <button className="solid" onClick={() => query.refetch()}>
            Retry
          </button>
          <button onClick={logout}>Sign out</button>
        </div>
      </div>
    )
  if (!view) return <DashboardLoader />
  const { user } = view
  const data = view.kind === 'overview' ? view.data : undefined
  const metrics = data ? indicators(data, month) : []
  const alerts = data ? attention(data) : []
  const close = () => setPopup(null)
  const changeFilter = (v: string) => (v === 'custom' ? setPopup('custom') : setFilter(v))
  const openDetail = (d: Detail) => {
    const extra = alerts.find((a) => a.title === d.title)
    setPopup(extra ?? d)
  }
  function dialog(title: string, content: ReactNode) {
    return (
      <Modal key={title} title={title} close={close}>
        {content}
      </Modal>
    )
  }
  function overlay() {
    if (!popup) return null
    if (typeof popup === 'object') {
      if ('received' in popup)
        return dialog('Collector reconciliation', <CollectorInfo person={popup} />)
      return dialog(
        popup.title,
        <div className="form">
          <h1>{popup.value}</h1>
          <p>{popup.note}</p>
          {popup.title === 'Outstanding Cash' && data?.collectors && (
            <div className="info">
              {data.collectors.map((c) => (
                <p key={c.id}>
                  {c.name}
                  <b>{rupees(c.outstanding)}</b>
                </p>
              ))}
            </div>
          )}
        </div>,
      )
    }
    switch (popup) {
      case 'month':
        return dialog(
          'Collection month',
          <MonthPicker
            month={month}
            change={(m) => {
              setMonth(m)
              if (filter === 'custom') setFilter('6')
              close()
            }}
          />,
        )
      case 'custom':
        return dialog(
          'Custom range',
          <Range
            from={from}
            to={to}
            apply={(from, to) => {
              setCustom({ from, to })
              setFilter('custom')
              close()
            }}
          />,
        )
      case 'alerts':
        return dialog(
          'Operational alerts',
          data ? (
            <div className="info">
              {alerts.map((a) => (
                <button key={a.title} onClick={() => openDetail(a)}>
                  {a.title}
                  <b>{a.value}</b>
                </button>
              ))}
            </div>
          ) : view?.kind === 'personal' ? (
            <p>
              {view.data.visits.length} visits remaining · {rupees(view.data.outstanding)} outstanding
            </p>
          ) : null,
        )
      case 'search':
        return dialog(
          'Search dashboard',
          <SearchPanel
            items={[
              ...metrics,
              ...alerts.filter((a) => !metrics.some((m) => m.title === a.title)),
              ...(data?.collectors?.map((c) => ({
                title: c.name,
                value: rupees(c.total),
                note: 'Collected in ' + period(month),
                icon: Users,
                tone: 'green',
              })) ?? []),
              ...(data?.funds.map((f) => ({
                title: f.name,
                value: rupees(f.amount),
                note: 'Fund collections in ' + period(month),
                icon: Coins,
                tone: 'green',
              })) ?? []),
            ]}
            open={openDetail}
          />,
        )
    }
  }
  return (
    <PortalFrame
      user={user}
      preview={preview}
      data={data}
      logout={logout}
      controls={{
        month,
        updating: query.isPlaceholderData,
        refreshing: query.isFetching || (outside && report.isFetching),
        refresh: () => {
          void query.refetch()
          if (outside) void report.refetch()
        },
        choose: () => setPopup('month'),
        search: () => setPopup('search'),
        alerts: () => setPopup('alerts'),
        hasAlerts: data
          ? alerts.some((a) => !['0', '₹0', 'Unavailable'].includes(a.value))
          : view.kind === 'personal' && !!(view.data.visits.length || view.data.outstanding),
      }}
    >
      <main ref={dashboardRef} className="dashboard" aria-busy={query.isPlaceholderData}>
        {query.isPlaceholderData && (
          <span role="status" className="sr-only">
            Updating to {period(requestedMonth)}
          </span>
        )}
        <Banner />
        {data ? (
          <>
            {data.collectors === null && (
              <div className="warning" role="status">
                Cash handovers are unavailable.{' '}
                <button onClick={() => query.refetch()}>
                  <RefreshCw /> Retry
                </button>
              </div>
            )}
            <Stats items={metrics} open={openDetail} />
            <div className="panels">
              <Progress counts={data.counts} />
              <Trends
                trend={trend}
                updating={outside && report.isFetching}
                retry={() => (outside ? report.refetch() : query.refetch())}
                filter={filter}
                range={from + ' to ' + to}
                select={changeFilter}
              />
              <Funds data={data} />
              <Collectors key={month} items={data.collectors} open={setPopup} />
            </div>
            <Shortcuts preview={preview} />
          </>
        ) : view.kind === 'personal' ? (
          <Worklist data={view.data} />
        ) : null}
      </main>
      {overlay()}
    </PortalFrame>
  )
}
