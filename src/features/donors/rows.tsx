import { KeyRound, Pencil, Power, PowerOff } from 'lucide-react'
import type { Change } from './donor-change'
import { useState, Fragment } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, Box, MapPin, LockKeyhole, ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import type { Staff } from '@/features/dashboard/model'
import { useT } from '@/i18n/provider'
import { initials } from '@/lib/format'
import { can } from '@/lib/routes'
import { languages, formatMobile, type Donor, type Summary, type Sample } from './model'
import { donorSummary, gallaAddress } from './actions'

function Address({
  actor,
  donor,
  box,
  preview,
}: {
  actor: string
  donor: string
  box: Summary['gallas'][number]
  preview: boolean
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const lookup = useQuery({
    queryKey: ['address', actor, donor, box.id],
    queryFn: () => gallaAddress(box.id, donor, actor),
    enabled: open && !preview,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  return (
    <div className="assigned-box">
      <span className="assignment-icon">
        <Box size={19} />
      </span>
      <div className="assignment-info">
        <b>{box.displayCode}</b>
        <span>
          <MapPin size={13} />
          {box.area}
        </span>
      </div>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        {t(open ? 'Hide address' : 'Show address')}
        <span className="sr-only"> {box.displayCode}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <p role="status">
          <MapPin size={15} />
          {preview
            ? '12, Main Road, ' + box.area + ', Surat'
            : lookup.isPending
              ? t('Loading address…')
              : lookup.data?.ok
                ? (lookup.data.data ?? t('This Galla changed. Refresh the list.'))
                : t.message(lookup.data?.message ?? 'Address unavailable.')}
        </p>
      )}
    </div>
  )
}

type Assign = (donor: Donor) => void
type Context = { user: Staff; sample: Sample | null }
function Expanded({ donor: d, user, sample, assign }: Context & { donor: Donor; assign: Assign }) {
  const t = useT()
  const actor = user.id
  const lookup = useQuery({
    queryKey: ['donor-summary', actor, d.id],
    queryFn: () => donorSummary(d.id, actor),
    enabled: !sample,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  const summary = sample
    ? (sample.summaries[d.id] ?? { gallas: [], lifetimeTotal: 0 })
    : lookup.data?.ok
      ? lookup.data.data
      : null
  return (
    <div className="donor-extra" id={'record-' + d.id}>
      <div className="assignment-list">
        <header>
          <b>
            {t('Assigned Gallas')} {summary && '(' + summary.gallas.length + ')'}
          </b>
          {summary && d.status === 'ACTIVE' && can(user, 'MANAGE_DONORS') && (
            <button type="button" className="directory-btn" onClick={() => assign(d)}>
              + {t('Add Galla')}
            </button>
          )}
        </header>
        {summary ? (
          summary.gallas.length ? (
            summary.gallas.map((g) => (
              <Address key={g.id} actor={actor} donor={d.id} box={g} preview={!!sample} />
            ))
          ) : (
            <p>{t('No active Gallas')}</p>
          )
        ) : lookup.isPending ? (
          <p role="status">{t('Loading…')}</p>
        ) : (
          <p role="alert">
            {t.message(
              lookup.data?.ok === false ? lookup.data.message : 'Check your connection and try again.',
            )}{' '}
            <button onClick={() => lookup.refetch()}>{t('Retry')}</button>
          </p>
        )}
      </div>
    </div>
  )
}
const headers = {
  name: 'Donor',
  mobile: 'Mobile number',
  preferredLanguage: 'Language',
  activeGallas: 'Active Gallas',
  createdAt: 'Registered',
  status: 'Status',
}
export type Sort = { key: keyof typeof headers; ascending: boolean }
export function sortedPage(rows: Donor[], sort: Sort | null) {
  if (!sort) return rows
  const { key, ascending } = sort
  const value = (d: Donor) => (key === 'preferredLanguage' ? languages[d.preferredLanguage] : d[key])
  return [...rows].sort(
    (a, b) =>
      String(value(a)).localeCompare(String(value(b)), 'en-IN', { numeric: true, sensitivity: 'base' }) *
      (ascending ? 1 : -1),
  )
}
export function DonorRows({
  assign,
  manage,
  rows,
  user,
  sample,
  sort,
  change,
}: Context & {
  assign: Assign
  manage: (change: Change) => void
  rows: Donor[]
  sort: Sort | null
  change: (next: Sort | null) => void
}) {
  const t = useT()
  const [expanded, setExpanded] = useState('')
  const edits = can(user, 'MANAGE_DONORS')
  const resets = can(user, 'RESET_DONOR_PIN')
  return (
    <table className="directory-table" aria-label={t('Donor directory')}>
      <thead>
        <tr>
          {(Object.keys(headers) as Sort['key'][]).map((key) => {
            const active = sort?.key === key
            const Icon = active ? (sort.ascending ? ArrowUp : ArrowDown) : ArrowUpDown
            return (
              <th
                scope="col"
                key={key}
                aria-sort={active ? (sort.ascending ? 'ascending' : 'descending') : 'none'}
              >
                <button
                  title={t('Sort this page')}
                  onClick={() =>
                    change(
                      !active
                        ? { key, ascending: true }
                        : sort.ascending
                          ? { key, ascending: false }
                          : null,
                    )
                  }
                >
                  {t(headers[key])} <Icon size={13} />
                </button>
              </th>
            )
          })}
          <th scope="col">
            <span className="sr-only">{t('Actions')}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((d, i) => {
          const open = expanded === d.id
          const toggle = () => setExpanded(open ? '' : d.id)
          return (
            <Fragment key={d.id}>
              <tr
                className={'donor-entry' + (open ? ' open' : '')}
                style={{ animationDelay: Math.min(i, 8) * 24 + 'ms' }}
              >
                <th scope="row">
                  <button onClick={toggle} aria-expanded={open}>
                    <span
                      aria-hidden="true"
                      className={'donor-avatar tint-' + (d.name.codePointAt(0)! % 5)}
                    >
                      {initials(d.name)}
                    </span>
                    <span>
                      <strong>{d.name}</strong>
                      <small>{d.number ? 'ID · ' + d.number : t('No Galla yet')}</small>
                    </span>
                  </button>
                </th>
                <td>{formatMobile(d.mobile)}</td>
                <td>{t(languages[d.preferredLanguage])}</td>
                <td>
                  <span className="box-count">
                    <Box size={15} />
                    {d.activeGallas}
                    <span className="mobile-only">{t(d.activeGallas === 1 ? 'Galla' : 'Gallas')}</span>
                  </span>
                </td>
                <td>{t.date(d.createdAt)}</td>
                <td>
                  <span className={'donor-status ' + d.status.toLowerCase()}>
                    {t(d.status === 'ACTIVE' ? 'Active' : 'Inactive')}
                  </span>
                  {d.locked && <LockKeyhole size={14} aria-label={t('Locked')} />}
                </td>
                <td>
                  <div className="donor-row-actions">
                    {edits && (
                      <button
                        className="icon-btn"
                        title={t('Edit donor')}
                        aria-label={t('Edit {name}', { name: d.name })}
                        onClick={() => manage({ mode: 'edit', donor: d })}
                      >
                        <Pencil size={15} />
                      </button>
                    )}
                    {resets && d.status === 'ACTIVE' && (
                      <button
                        className="icon-btn"
                        title={t('Reset PIN')}
                        aria-label={t('Reset PIN of {name}', { name: d.name })}
                        onClick={() => manage({ mode: 'pin', donor: d })}
                      >
                        <KeyRound size={15} />
                      </button>
                    )}
                    {!edits ? null : d.status === 'ACTIVE' ? (
                      <button
                        className="icon-btn donor-delete"
                        title={t('Deactivate donor')}
                        aria-label={t('Deactivate {name}', { name: d.name })}
                        onClick={() => manage({ mode: 'deactivate', donor: d })}
                      >
                        <PowerOff size={15} />
                      </button>
                    ) : (
                      <button
                        className="icon-btn donor-activate"
                        title={t('Activate donor')}
                        aria-label={t('Activate {name}', { name: d.name })}
                        onClick={() => manage({ mode: 'activate', donor: d })}
                      >
                        <Power size={15} />
                      </button>
                    )}
                    <button
                      aria-expanded={open}
                      aria-label={t(open ? 'Collapse {name}' : 'Expand {name}', { name: d.name })}
                      onClick={toggle}
                      className="icon-btn"
                    >
                      <ChevronDown size={17} />
                    </button>
                  </div>
                </td>
              </tr>
              {open && (
                <tr className="expanded-row">
                  <td colSpan={7}>
                    <Expanded assign={assign} user={user} sample={sample} donor={d} />
                  </td>
                </tr>
              )}
            </Fragment>
          )
        })}
      </tbody>
    </table>
  )
}
