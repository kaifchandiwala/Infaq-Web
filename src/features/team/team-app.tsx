'use client'
import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ShieldCheck, UserRoundPlus, Users } from 'lucide-react'
import { PortalFrame, usePortalExit } from '@/components/layout/portal'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { Modal } from '@/components/ui/dialog'
import { Done, Feedback, phone } from '@/components/ui/live-page'
import { LoadFailed, NoAccess } from '@/components/ui/states'
import type { Staff } from '@/features/dashboard/model'
import { useT } from '@/i18n/provider'
import { number, rupees } from '@/lib/format'
import { accessGuide, headAccess, roleGuide, strongEnough, toggleAccess } from '@/lib/roles'
import type { Permission } from '@/lib/routes'
import { createMember, deleteMember, loadTeam, updateMember, type Member } from './actions'

type Data = { user: Staff; members: Member[] | null }
type Popup =
  | { kind: 'add' }
  | { kind: 'edit'; member: Member }
  | { kind: 'status'; member: Member }
  | { kind: 'delete'; member: Member }
const roleKeys = { admin: 'isAdmin', head: 'isHead', collector: 'isCollector' } as const
/** A collector without any extra access: the only kind of account a non-Admin may manage. */
const plainCollector = (m: Member) => !m.isAdmin && !m.isHead && !m.permissions.length

export function TeamApp({ sample }: { sample: Data | null }) {
  const t = useT()
  const preview = !!sample
  const { exit, logout } = usePortalExit(preview)
  const [local, setLocal] = useState<Member[]>(sample?.members ?? [])
  const [popup, setPopup] = useState<Popup | null>(null)
  const [search, setSearch] = useState('')
  const [show, setShow] = useState<'ACTIVE' | 'INACTIVE' | ''>('ACTIVE')
  const [guide, setGuide] = useState(false)
  const [notice, setNotice] = useState('')
  const query = useQuery({
    queryKey: ['team', preview],
    retry: false,
    enabled: !preview,
    queryFn: loadTeam,
  })

  if (exit) return exit
  const result = preview
    ? { ok: true as const, data: { user: sample!.user, members: local } }
    : query.data
  if (!result) return <DashboardLoader label="Loading team…" />
  if (!result.ok) return <LoadFailed message={result.message} retry={() => query.refetch()} />
  const { user, members } = result.data
  if (!members)
    return (
      <PortalFrame user={user} preview={preview} logout={logout}>
        <NoAccess />
      </PortalFrame>
    )

  const admin = user.roles.admin
  const active = members.filter((m) => m.status === 'ACTIVE')
  const low = search.trim().toLowerCase()
  const shown = members.filter(
    (m) =>
      (!show || m.status === show) &&
      (!low ||
        m.name.toLowerCase().includes(low) ||
        m.mobile.includes(low.replace(/\D/g, '') || '\u0000')),
  )

  function done(message: string, saved?: Member, deleted?: string) {
    setPopup(null)
    setNotice(message)
    if (!preview) void query.refetch()
    else if (deleted) setLocal((list) => list.filter((m) => m.id !== deleted))
    else if (saved)
      setLocal((list) =>
        list.some((m) => m.id === saved.id)
          ? list.map((m) => (m.id === saved.id ? saved : m))
          : [...list, saved],
      )
  }

  return (
    <PortalFrame user={user} preview={preview} logout={logout}>
      <main className="work-page">
        <section className="stat-row" aria-label={t('Team summary')}>
          <div className="stat-card">
            <span>{t('Active staff')}</span>
            <strong>{number(active.length)}</strong>
            <small>{t('{n} inactive', { n: members.length - active.length })}</small>
          </div>
          <div className="stat-card">
            <span>{t('Administrators')}</span>
            <strong>{number(active.filter((m) => m.isAdmin).length)}</strong>
            <small>{t('Full access')}</small>
          </div>
          <div className="stat-card">
            <span>{t('Heads')}</span>
            <strong>{number(active.filter((m) => m.isHead).length)}</strong>
            <small>{t('Day-to-day operations')}</small>
          </div>
          <div className="stat-card">
            <span>{t('Collectors')}</span>
            <strong>{number(active.filter((m) => m.isCollector).length)}</strong>
            <small>{t('Collect from Galla boxes')}</small>
          </div>
        </section>

        <section className="card">
          <button
            className="link-btn"
            aria-expanded={guide}
            aria-controls="role-guide"
            onClick={() => setGuide(!guide)}
          >
            {t(guide ? '− Hide what each role can do' : '+ What can each role do?')}
          </button>
          <div className="reveal" id="role-guide" data-open={guide}>
            <div>
              <div className="role-guide">
                {roleGuide.map((r) => (
                  <article key={r.key}>
                    <h3>{t(r.name)}</h3>
                    <p>{t(r.summary)}</p>
                    <ul className="can-list">
                      {r.can.map((c) => (
                        <li key={c}>
                          <ShieldCheck aria-hidden="true" />
                          {t(c)}
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
              <p className="muted-note" style={{ marginTop: 10 }}>
                {t(
                  'A person can hold more than one role, for example Head and Collector. The Admin can switch each access on or off for one person.',
                )}
              </p>
            </div>
          </div>
        </section>

        <Done text={notice} />

        <section className="gallas-directory">
          <header>
            <h2>
              <Users />
              {t('Staff members')}
            </h2>
            <div className="toolbar">
              <select
                aria-label={t('Account status')}
                value={show}
                onChange={(e) => setShow(e.target.value as typeof show)}
              >
                <option value="ACTIVE">{t('Active')}</option>
                <option value="INACTIVE">{t('Inactive')}</option>
                <option value="">{t('All')}</option>
              </select>
              <input
                type="search"
                aria-label={t('Search staff')}
                placeholder={t('Name or mobile')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button className="solid" onClick={() => setPopup({ kind: 'add' })}>
                <UserRoundPlus /> {t('Add staff')}
              </button>
            </div>
          </header>
          <div aria-busy={query.isFetching}>
            <table>
              <thead>
                <tr>
                  {['Name', 'Roles', 'Gallas', 'Cash in hand', 'Last sign-in', 'Status', 'Actions'].map(
                    (h) => (
                      <th key={h}>{t(h)}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">
                      {m.name}
                      {m.id === user.id && ' ' + t('(you)')}
                      <span className="cell-sub">{phone(m.mobile)}</span>
                    </th>
                    <td data-label={t('Roles')}>
                      <div className="pills">
                        {m.isAdmin && (
                          <span className="pill" data-tone="good">
                            {t('Admin')}
                          </span>
                        )}
                        {m.isHead && (
                          <span className="pill" data-tone="gold">
                            {t('Head')}
                          </span>
                        )}
                        {m.isCollector && <span className="pill">{t('Collector')}</span>}
                      </div>
                    </td>
                    <td data-label={t('Gallas')}>{m.assignedGallas ? number(m.assignedGallas) : '—'}</td>
                    <td data-label={t('Cash in hand')} className="amount">
                      {m.outstandingCash ? rupees(m.outstandingCash) : '—'}
                    </td>
                    <td data-label={t('Last sign-in')}>
                      {m.lastLoginAt ? t.date(m.lastLoginAt) : t('Never')}
                    </td>
                    <td data-label={t('Status')}>
                      {m.status === 'INACTIVE' ? (
                        <span className="pill" data-tone="warn">
                          {t('Inactive')}
                        </span>
                      ) : m.locked ? (
                        <span className="pill" data-tone="gold">
                          {t('Locked')}
                        </span>
                      ) : (
                        <span className="pill" data-tone="good">
                          {t('Active')}
                        </span>
                      )}
                    </td>
                    <td data-label={t('Actions')} data-wide>
                      <div className="row-actions">
                        {(admin || plainCollector(m)) && (
                          <button
                            aria-label={t('Edit {name}', { name: m.name })}
                            onClick={() => setPopup({ kind: 'edit', member: m })}
                          >
                            {t(admin ? 'Edit' : 'Reset password')}
                          </button>
                        )}
                        {admin && m.id !== user.id && (
                          <button
                            className={m.status === 'ACTIVE' ? 'danger' : undefined}
                            aria-label={t(
                              m.status === 'ACTIVE' ? 'Deactivate {name}' : 'Reactivate {name}',
                              { name: m.name },
                            )}
                            onClick={() => setPopup({ kind: 'status', member: m })}
                          >
                            {t(m.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate')}
                          </button>
                        )}
                        {admin && m.id !== user.id && (
                          <button
                            className="danger"
                            aria-label={t('Delete {name}', { name: m.name })}
                            onClick={() => setPopup({ kind: 'delete', member: m })}
                          >
                            {t('Delete')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <p>{t('No staff match these filters.')}</p>}
          </div>
        </section>
      </main>

      {(popup?.kind === 'add' || popup?.kind === 'edit') && (
        <MemberDialog
          member={popup.kind === 'edit' ? popup.member : null}
          self={user.id}
          admin={admin}
          preview={preview}
          close={() => setPopup(null)}
          saved={(m, created) =>
            done(
              t(created ? '{name} added. Share the password with them.' : '{name} updated.', {
                name: m.name,
              }),
              m,
            )
          }
        />
      )}
      {popup?.kind === 'status' && (
        <StatusDialog
          member={popup.member}
          preview={preview}
          close={() => setPopup(null)}
          saved={(m) =>
            done(
              t(m.status === 'ACTIVE' ? '{name} can sign in again.' : '{name} can no longer sign in.', {
                name: m.name,
              }),
              m,
            )
          }
        />
      )}
      {popup?.kind === 'delete' && (
        <DeleteDialog
          member={popup.member}
          preview={preview}
          close={() => setPopup(null)}
          deleted={(m) => done(t('{name} was deleted.', { name: m.name }), undefined, m.id)}
        />
      )}
    </PortalFrame>
  )
}

function makePassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits = '23456789'
  const all = letters + digits
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length]
  const chars = [pick(letters), pick(digits), ...Array.from({ length: 10 }, () => pick(all))]
  return chars.sort(() => crypto.getRandomValues(new Uint8Array(1))[0] - 128).join('')
}

function MemberDialog({
  member,
  self,
  admin,
  preview,
  close,
  saved,
}: {
  member: Member | null
  self: string
  /** Without it only a plain collector can be added, and only the password changed. */
  admin: boolean
  preview: boolean
  close: () => void
  saved: (m: Member, created: boolean) => void
}) {
  const t = useT()
  const editing = !!member
  const isSelf = member?.id === self
  const [name, setName] = useState(member?.name ?? '')
  const [mobile, setMobile] = useState(member?.mobile ?? '')
  const [password, setPassword] = useState('')
  const [reset, setReset] = useState(!editing || !admin)
  const [roles, setRoles] = useState({
    isAdmin: member?.isAdmin ?? false,
    isHead: member?.isHead ?? false,
    isCollector: member?.isCollector ?? true,
  })
  const [access, setAccess] = useState<string[]>(member?.permissions ?? [])
  const accessChanged =
    !roles.isAdmin &&
    (access.length !== (member?.permissions.length ?? 0) ||
      access.some((key) => !member?.permissions.includes(key)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const digits = mobile.replace(/\D/g, '').slice(-10)
    if (name.trim().length < 2) return setError('Enter the full name.')
    if (!editing && !/^[6-9]\d{9}$/.test(digits))
      return setError('Enter a valid 10-digit mobile number.')
    if (!roles.isAdmin && !roles.isHead && !roles.isCollector) return setError('Pick at least one role.')
    if (reset && !strongEnough(password))
      return setError('Password needs at least 10 characters with letters and numbers.')
    setBusy(true)
    setError('')
    if (preview) {
      saved(
        {
          ...(member ?? {
            id: 'm-' + crypto.randomUUID(),
            mobile: digits,
            status: 'ACTIVE' as const,
            createdAt: new Date().toISOString(),
            assignedGallas: 0,
            lastLoginAt: null,
            locked: false,
            outstandingCash: 0,
          }),
          name: name.trim(),
          ...roles,
          permissions: roles.isAdmin ? accessGuide.map((a) => a.key) : access,
        },
        !editing,
      )
      return
    }
    try {
      const result = member
        ? await updateMember({
            id: member.id,
            ...(name.trim() !== member.name && { name: name.trim() }),
            ...(roles.isAdmin !== member.isAdmin && { isAdmin: roles.isAdmin }),
            ...(roles.isHead !== member.isHead && { isHead: roles.isHead }),
            ...(roles.isCollector !== member.isCollector && { isCollector: roles.isCollector }),
            ...(accessChanged && { permissions: access as Permission[] }),
            ...(reset && { password }),
          })
        : await createMember({
            name: name.trim(),
            mobile: digits,
            password,
            ...roles,
            ...(admin && !roles.isAdmin && { permissions: access as Permission[] }),
          })
      if (result.ok) saved(result.data, !editing)
      else setError(result.message)
    } catch {
      setError('Could not confirm the change. Refresh the team list before retrying.')
    } finally {
      setBusy(false)
    }
  }

  const changed =
    !member ||
    reset ||
    accessChanged ||
    name.trim() !== member.name ||
    roles.isAdmin !== member.isAdmin ||
    roles.isHead !== member.isHead ||
    roles.isCollector !== member.isCollector

  return (
    <Modal
      className="work-modal"
      title={editing ? t('Edit {name}', { name: member.name }) : t('Add staff member')}
      description={
        editing ? phone(member.mobile) : t('They sign in with their mobile number and this password.')
      }
      close={() => !busy && close()}
    >
      <form className="work-form" onSubmit={submit}>
        <label>
          {t('Full name')}
          <input
            placeholder={t('Enter full name')}
            value={name}
            maxLength={100}
            disabled={busy || (editing && !admin)}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {!editing && (
          <label>
            {t('Mobile number')}
            <input
              type="tel"
              inputMode="numeric"
              placeholder={t('10-digit number')}
              value={mobile}
              disabled={busy}
              onChange={(e) => setMobile(e.target.value)}
            />
          </label>
        )}
        {admin && (
          <fieldset>
            <legend>{t('Roles')}</legend>
            {roleGuide.map((r) => {
              const key = roleKeys[r.key]
              const locked = isSelf && key === 'isAdmin' && member.isAdmin
              return (
                <label key={r.key} className="check">
                  <input
                    type="checkbox"
                    checked={roles[key]}
                    disabled={busy || locked}
                    onChange={(e) => {
                      setRoles({ ...roles, [key]: e.target.checked })
                      // A Head starts with the usual access; the switches below change it.
                      if (key === 'isHead') setAccess(e.target.checked ? headAccess : [])
                    }}
                  />
                  <span>
                    {t(r.name)}
                    <small>{t(locked ? 'You cannot remove your own Admin role.' : r.summary)}</small>
                  </span>
                </label>
              )
            })}
          </fieldset>
        )}
        {admin && !roles.isAdmin && (
          <fieldset>
            <legend>{t('What can this person do?')}</legend>
            {accessGuide.map((a) => (
              <label key={a.key} className="check">
                <input
                  type="checkbox"
                  checked={access.includes(a.key)}
                  disabled={busy}
                  onChange={() => setAccess(toggleAccess(access, a.key))}
                />
                <span>{t(a.name)}</span>
              </label>
            ))}
            <p className="muted-note">
              {t('With everything off, a collector sees only their own Gallas, entries and cash.')}
            </p>
          </fieldset>
        )}
        {editing && admin && (
          <label className="check">
            <input
              type="checkbox"
              checked={reset}
              disabled={busy}
              onChange={(e) => setReset(e.target.checked)}
            />
            <span>
              {t('Reset password')}
              <small>{t('Use this if they forgot it or the account is locked.')}</small>
            </span>
          </label>
        )}
        {reset && (
          <label>
            {t(editing ? 'New password' : 'Password')}{' '}
            <small>{t('At least 10 characters, with letters and numbers')}</small>
            <div className="two">
              <input
                placeholder={t('Enter password')}
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={password}
                disabled={busy}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="ghost"
                disabled={busy}
                onClick={() => setPassword(makePassword())}
              >
                {t('Generate')}
              </button>
            </div>
          </label>
        )}
        {editing && !isSelf && (
          <p className="muted-note">
            {t('Changing roles, access or the password signs this person out of every device.')}
          </p>
        )}
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {t('Cancel')}
          </button>
          <button className="solid" disabled={busy || !changed}>
            {t(busy ? 'Saving…' : editing ? 'Save changes' : 'Add staff')}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function StatusDialog({
  member,
  preview,
  close,
  saved,
}: {
  member: Member
  preview: boolean
  close: () => void
  saved: (m: Member) => void
}) {
  const t = useT()
  const deactivate = member.status === 'ACTIVE'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function confirm() {
    const status = deactivate ? ('INACTIVE' as const) : ('ACTIVE' as const)
    setBusy(true)
    setError('')
    if (preview) return saved({ ...member, status })
    try {
      const result = await updateMember({ id: member.id, status })
      if (result.ok) saved(result.data)
      else setError(result.message)
    } catch {
      setError('Could not confirm the change. Refresh the team list before retrying.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      className="work-modal"
      title={t(deactivate ? 'Deactivate {name}?' : 'Reactivate {name}?', { name: member.name })}
      close={() => !busy && close()}
    >
      <div className="work-form">
        <p className="muted-note">
          {t(
            deactivate
              ? 'They will be signed out everywhere and cannot sign in. Their past collections stay in the records.'
              : 'They will be able to sign in again with their existing password.',
          )}
          {deactivate && member.assignedGallas > 0 && (
            <>
              {' '}
              {t('They still have {n} Gallas. Assign those to someone else.', {
                n: member.assignedGallas,
              })}
            </>
          )}
        </p>
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {t('Cancel')}
          </button>
          <button
            type="button"
            className={deactivate ? 'ghost danger' : 'solid'}
            disabled={busy}
            onClick={() => void confirm()}
          >
            {t(busy ? 'Saving…' : deactivate ? 'Deactivate' : 'Reactivate')}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function DeleteDialog({
  member,
  preview,
  close,
  deleted,
}: {
  member: Member
  preview: boolean
  close: () => void
  deleted: (m: Member) => void
}) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function confirm() {
    setBusy(true)
    setError('')
    if (preview) {
      setBusy(false)
      if (member.assignedGallas > 0 || member.lastLoginAt)
        return setError(
          'This staff member has boxes, collections or other records. Deactivate the account instead so the history stays intact.',
        )
      return deleted(member)
    }
    try {
      const result = await deleteMember(member.id)
      if (result.ok) deleted(member)
      else setError(result.message)
    } catch {
      setError('Could not confirm the deletion. Refresh the team list before retrying.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      className="work-modal"
      title={t('Delete {name}?', { name: member.name })}
      close={() => !busy && close()}
    >
      <div className="work-form">
        <p className="muted-note">
          {t(
            'This permanently removes the account. Use it for an account created by mistake. Staff who have boxes, collections or other records cannot be deleted. Deactivate them instead.',
          )}
        </p>
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            {t('Cancel')}
          </button>
          <button type="button" className="ghost danger" disabled={busy} onClick={() => void confirm()}>
            {t(busy ? 'Deleting…' : 'Delete permanently')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
