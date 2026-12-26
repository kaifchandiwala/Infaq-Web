import {
  matchByDataKey,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LabelList,
  PieChart,
  Pie,
} from 'recharts'
import { LoaderCircle } from 'lucide-react'
import { useT } from '@/i18n/provider'
import { compact, rupees } from '@/lib/format'
import type { Dashboard } from './model'
const colors = ['#15582e', '#d8af3c', '#607e94', '#7549b8', '#358f87', '#c26845', '#a53865']
export function Funds({ data }: { data: Dashboard }) {
  const t = useT()
  const funds = data.funds.map((f, i) => ({
    ...f,
    name: t.label(f.labels ?? {}, f.name),
    fill: colors[i] ?? 'hsl(' + i * 137.5 + ' 45% 43%)',
  }))
  return (
    <section className="panel funds-card">
      <h2>{t('Fund-wise Collection')}</h2>
      {!data.total ? (
        <div className="empty">{t('No collections in this period.')}</div>
      ) : funds.reduce((n, f) => n + f.amount, 0) !== data.total ? (
        <div className="empty">{t('Fund totals do not add up yet.')}</div>
      ) : (
        <div className="funds">
          <div className="donut" aria-hidden>
            <ResponsiveContainer minWidth={1} minHeight={1} width="100%" height="100%">
              <PieChart>
                <Pie
                  data={funds}
                  nameKey="name"
                  dataKey="amount"
                  innerRadius="65%"
                  outerRadius="99%"
                  startAngle={90}
                  endAngle={-270}
                  stroke="var(--surface)"
                  strokeWidth={1.5}
                  isAnimationActive="auto"
                  animationBegin={0}
                  animationDuration={420}
                  animationEasing="ease-out"
                  animationMatchBy={matchByDataKey('code')}
                />
              </PieChart>
            </ResponsiveContainer>
            <div>
              <b>₹{compact(data.total)}</b>
              {t('Total')}
            </div>
          </div>
          <div className="legend">
            {funds.map((f) => (
              <div key={f.code}>
                <i style={{ background: f.fill }} />
                <span title={f.name}>{f.name}</span>
                <strong>{rupees(f.amount)}</strong>
                <small>{((100 * f.amount) / data.total).toFixed(1)}%</small>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
export function Trends({
  trend,
  updating,
  retry,
  filter,
  select,
  range,
}: {
  range: string
  trend: Dashboard['trend']
  updating: boolean
  retry: () => void
  filter: string
  select: (filter: string) => void
}) {
  const t = useT()
  const points = trend?.map((p, i) => ({
    ...p,
    fill: i === trend.length - 1 ? 'var(--bar-dark)' : 'var(--bar)',
  }))
  const dense = (points?.length ?? 0) > 6
  return (
    <section className="panel trends" aria-busy={updating}>
      <h2>
        {t('Collection Trends')}
        {updating && <LoaderCircle size={14} className="animate-spin" aria-label={t('Updating…')} />}
        {filter === 'custom' && (
          <button
            className="range-edit"
            onClick={() => select('custom')}
            aria-label={t('Edit custom range')}
          >
            {range}
          </button>
        )}
        <select
          aria-label={t('Trend period')}
          className={filter === 'custom' ? 'custom-select' : undefined}
          value={filter}
          onChange={(e) => select(e.target.value)}
        >
          <option value="6">{t('Last 6 Months')}</option>
          <option value="12">{t('Last 12 Months')}</option>
          <option value="year">{t('Year to Date')}</option>
          <option value="custom">{t('Custom range')}</option>
        </select>
      </h2>
      {!points ? (
        <div className="empty">
          {updating ? (
            t('Updating…')
          ) : (
            <span>
              {t('Trend data unavailable.')}{' '}
              <button className="more" onClick={retry}>
                {t('Retry')}
              </button>
            </span>
          )}
        </div>
      ) : !points.some((p) => p.totalAmount) ? (
        <div className="empty">{t('No collections in this range.')}</div>
      ) : (
        <div className="plot">
          <ResponsiveContainer minWidth={1} minHeight={1} width="100%" height="100%">
            <BarChart
              data={points}
              margin={{ top: 15, right: 2, left: 0, bottom: 0 }}
              barCategoryGap="14%"
            >
              <CartesianGrid vertical={false} stroke="var(--line)" />
              <XAxis
                dataKey="month"
                tickFormatter={(v) => t.period(v, true)}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--sub)', fontSize: 11 }}
                height={21}
                minTickGap={5}
              />
              <YAxis
                width={36}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--sub)', fontSize: 10 }}
                tickFormatter={compact}
              />
              <Tooltip
                cursor={{ fill: 'var(--muted)' }}
                labelFormatter={(v) => t.period(String(v))}
                contentStyle={{
                  background: 'var(--surface)',
                  border: '1px solid var(--line)',
                  borderRadius: 9,
                  fontSize: 12,
                }}
                formatter={(v) => [rupees(Number(v)), t('Collected')]}
              />
              <Bar
                dataKey="totalAmount"
                radius={[4, 4, 0, 0]}
                maxBarSize={54}
                isAnimationActive="auto"
                animationDuration={460}
                animationEasing="ease-out"
                animationMatchBy={matchByDataKey('month')}
              >
                {!dense && (
                  <LabelList
                    dataKey="totalAmount"
                    position="top"
                    formatter={(v) => '₹' + compact(Number(v))}
                    fontSize={10}
                    fontWeight={700}
                    fill="var(--ink)"
                  />
                )}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <ul className="sr-only">
            {points.map((p) => (
              <li key={p.month}>
                {t.period(p.month)} {rupees(p.totalAmount)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
