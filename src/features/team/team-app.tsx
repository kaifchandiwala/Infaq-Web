'use client'
import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, ShieldCheck, UserRoundPlus, Users } from 'lucide-react'
import { PortalFrame, usePortalExit } from '@/components/layout/portal'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { Modal } from '@/components/ui/dialog'
import { LoadFailed, NoAccess } from '@/components/ui/states'
import type { Staff } from '@/features/dashboard/model'
import { number, zone } from '@/lib/format'
import { roleGuide, strongEnough } from '@/lib/roles'
import { createMember, deleteMember, loadTeam, updateMember, type Member } from './actions'

type Data = { user: Staff; members: Member[] | null }
type Popup =
  | { kind: 'add' }
  | { kind: 'edit'; member: Member }
  | { kind: 'status'; member: Member }
  | { kind: 'delete'; member: Member }
const roleKeys = { admin: 'isAdmin', head: 'isHead', collector: 'isCollector' } as const
const phone = (m: string) => (m.length === 10 ? '+91 ' + m.slice(0, 5) + ' ' + m.slice(5) : m)
const seen = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: zone })
    : 'Never'

export function TeamApp({ sample }: { sample: Data | null }) {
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
  const result = preview ? { ok: true as const, data: { user: sample!.user, members: local } } : query.data
  if (!result) return <DashboardLoader label="Loading team…" />
  if (!result.ok) return <LoadFailed message={result.message} retry={() => query.refetch()} />
  const { user, members } = result.data
  if (!members)
    return (
      <PortalFrame user={user} preview={preview} logout={logout}>
        <NoAccess />
      </PortalFrame>
    )

  const active = members.filter((m) => m.status === 'ACTIVE')
  const low = search.trim().toLowerCase()
  const shown = members.filter(
    (m) =>
      (!show || m.status === show) &&
      (!low || m.name.toLowerCase().includes(low) || m.mobile.includes(low.replace(/\D/g, '') || '\u0000')),
  )

  function done(message: string, saved?: Member, deleted?: string) {
    setPopup(null)
    setNotice(message)
    if (!preview) void query.refetch()
    else if (deleted) setLocal((list) => list.filter((m) => m.id !== deleted))
    else if (saved)
      setLocal((list) => (list.some((m) => m.id === saved.id) ? list.map((m) => (m.id === saved.id ? saved : m)) : [...list, saved]))
  }

  return (
    <PortalFrame user={user} preview={preview} logout={logout}>
      <main className="work-page">
        <section className="stat-row" aria-label="Team summary">
          <div className="stat-card">
            <span>Active staff</span>
            <strong>{number(active.length)}</strong>
            <small>{members.length - active.length} inactive</small>
          </div>
          <div className="stat-card">
            <span>Administrators</span>
            <strong>{number(active.filter((m) => m.isAdmin).length)}</strong>
            <small>Full access</small>
          </div>
          <div className="stat-card">
            <span>Heads</span>
            <strong>{number(active.filter((m) => m.isHead).length)}</strong>
            <small>Day-to-day operations</small>
          </div>
          <div className="stat-card">
            <span>Collectors</span>
            <strong>{number(active.filter((m) => m.isCollector).length)}</strong>
            <small>Collect from Galla boxes</small>
          </div>
        </section>

        <section className="card">
          <button className="link-btn" aria-expanded={guide} aria-controls="role-guide" onClick={() => setGuide(!guide)}>
            {guide ? '− Hide what each role can do' : '+ What can each role do?'}
          </button>
          <div className="reveal" id="role-guide" data-open={guide}>
            <div>
              <div className="role-guide">
                {roleGuide.map((r) => (
                  <article key={r.key}>
                    <h3>{r.name}</h3>
                    <p>{r.summary}</p>
                    <ul className="can-list">
                      {r.can.map((c) => (
                        <li key={c}>
                          <ShieldCheck aria-hidden="true" />
                          {c}
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
              <p className="muted-note" style={{ marginTop: 10 }}>
                A person can hold more than one role, for example Head and Collector.
              </p>
            </div>
          </div>
        </section>

        {notice && (
          <p className="pill" data-tone="good" role="status">
            <CheckCircle2 size={14} /> {notice}
          </p>
        )}

        <section className="gallas-directory">
          <header>
            <h2>
              <Users />
              Staff members
            </h2>
            <div className="toolbar">
              <select aria-label="Account status" value={show} onChange={(e) => setShow(e.target.value as typeof show)}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="">All</option>
              </select>
              <input
                type="search"
                aria-label="Search staff"
                placeholder="Name or mobile"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button className="solid" onClick={() => setPopup({ kind: 'add' })}>
                <UserRoundPlus /> Add staff
              </button>
            </div>
          </header>
          <div aria-busy={query.isFetching}>
            <table>
              <thead>
                <tr>
                  {['Name', 'Roles', 'Last sign-in', 'Status', 'Actions'].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">
                      {m.name}
                      {m.id === user.id && ' (you)'}
                      <span className="cell-sub">{phone(m.mobile)}</span>
                    </th>
                    <td data-label="Roles">
                      <div className="pills">
                        {m.isAdmin && <span className="pill" data-tone="good">Admin</span>}
                        {m.isHead && <span className="pill" data-tone="gold">Head</span>}
                        {m.isCollector && <span className="pill">Collector</span>}
                      </div>
                    </td>
                    <td data-label="Last sign-in">{seen(m.lastLoginAt)}</td>
                    <td data-label="Status">
                      {m.status === 'INACTIVE' ? (
                        <span className="pill" data-tone="warn">Inactive</span>
                      ) : m.locked ? (
                        <span className="pill" data-tone="gold">Locked</span>
                      ) : (
                        <span className="pill" data-tone="good">Active</span>
                      )}
                    </td>
                    <td data-label="Actions">
                      <div className="row-actions">
                        <button aria-label={'Edit ' + m.name} onClick={() => setPopup({ kind: 'edit', member: m })}>
                          Edit
                        </button>
                        {m.id !== user.id && (
                          <button
                            className={m.status === 'ACTIVE' ? 'danger' : undefined}
                            aria-label={(m.status === 'ACTIVE' ? 'Deactivate ' : 'Reactivate ') + m.name}
                            onClick={() => setPopup({ kind: 'status', member: m })}
                          >
                            {m.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                          </button>
                        )}
                        {m.id !== user.id && (
                          <button
                            className="danger"
                            aria-label={'Delete ' + m.name}
                            onClick={() => setPopup({ kind: 'delete', member: m })}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <p>No staff match these filters.</p>}
          </div>
        </section>
      </main>

      {(popup?.kind === 'add' || popup?.kind === 'edit') && (
        <MemberDialog
          member={popup.kind === 'edit' ? popup.member : null}
          self={user.id}
          preview={preview}
          close={() => setPopup(null)}
          saved={(m, created) => done(created ? m.name + ' added. Share the password with them.' : m.name + ' updated.', m)}
        />
      )}
      {popup?.kind === 'status' && (
        <StatusDialog
          member={popup.member}
          preview={preview}
          close={() => setPopup(null)}
          saved={(m) => done(m.name + (m.status === 'ACTIVE' ? ' can sign in again.' : ' can no longer sign in.'), m)}
        />
      )}
      {popup?.kind === 'delete' && (
        <DeleteDialog
          member={popup.member}
          preview={preview}
          close={() => setPopup(null)}
          deleted={(m) => done(m.name + ' was deleted.', undefined, m.id)}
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

function Feedback({ text }: { text: string }) {
  return text ? (
    <p className="feedback" role="alert">
      {text}
    </p>
  ) : null
}

function MemberDialog({
  member,
  self,
  preview,
  close,
  saved,
}: {
  member: Member | null
  self: string
  preview: boolean
  close: () => void
  saved: (m: Member, created: boolean) => void
}) {
  const editing = !!member
  const isSelf = member?.id === self
  const [name, setName] = useState(member?.name ?? '')
  const [mobile, setMobile] = useState(member?.mobile ?? '')
  const [password, setPassword] = useState('')
  const [reset, setReset] = useState(!editing)
  const [roles, setRoles] = useState({
    isAdmin: member?.isAdmin ?? false,
    isHead: member?.isHead ?? false,
    isCollector: member?.isCollector ?? true,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const digits = mobile.replace(/\D/g, '').slice(-10)
    if (name.trim().length < 2) return setError('Enter the full name.')
    if (!editing && !/^[6-9]\d{9}$/.test(digits)) return setError('Enter a valid 10-digit mobile number.')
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
          }),
          name: name.trim(),
          ...roles,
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
            ...(reset && { password }),
          })
        : await createMember({ name: name.trim(), mobile: digits, password, ...roles })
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
    name.trim() !== member.name ||
    roles.isAdmin !== member.isAdmin ||
    roles.isHead !== member.isHead ||
    roles.isCollector !== member.isCollector

  return (
    <Modal
      className="work-modal"
      title={editing ? 'Edit ' + member.name : 'Add staff member'}
      description={editing ? phone(member.mobile) : 'They sign in with their mobile number and this password.'}
      close={() => !busy && close()}
    >
      <form className="work-form" onSubmit={submit}>
        <label>
          Full name
          <input value={name} maxLength={100} disabled={busy} onChange={(e) => setName(e.target.value)} />
        </label>
        {!editing && (
          <label>
            Mobile number
            <input
              type="tel"
              inputMode="numeric"
              placeholder="10-digit number"
              value={mobile}
              disabled={busy}
              onChange={(e) => setMobile(e.target.value)}
            />
          </label>
        )}
        <fieldset>
          <legend>Roles</legend>
          {roleGuide.map((r) => {
            const key = roleKeys[r.key]
            const locked = isSelf && key === 'isAdmin' && member.isAdmin
            return (
              <label key={r.key} className="check">
                <input
                  type="checkbox"
                  checked={roles[key]}
                  disabled={busy || locked}
                  onChange={(e) => setRoles({ ...roles, [key]: e.target.checked })}
                />
                <span>
                  {r.name}
                  <small>{locked ? 'You cannot remove your own Admin role.' : r.summary}</small>
                </span>
              </label>
            )
          })}
        </fieldset>
        {editing && (
          <label className="check">
            <input type="checkbox" checked={reset} disabled={busy} onChange={(e) => setReset(e.target.checked)} />
            <span>
              Reset password
              <small>Use this if they forgot it or the account is locked.</small>
            </span>
          </label>
        )}
        {reset && (
          <label>
            {editing ? 'New password' : 'Password'} <small>At least 10 characters, with letters and numbers</small>
            <div className="two">
              <input
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={password}
                disabled={busy}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="ghost" disabled={busy} onClick={() => setPassword(makePassword())}>
                Generate
              </button>
            </div>
          </label>
        )}
        {editing && !isSelf && (
          <p className="muted-note">Changing roles or the password signs this person out of every device.</p>
        )}
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className="solid" disabled={busy || !changed}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Add staff'}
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
      title={(deactivate ? 'Deactivate ' : 'Reactivate ') + member.name + '?'}
      close={() => !busy && close()}
    >
      <div className="work-form">
        <p className="muted-note">
          {deactivate
            ? 'They will be signed out everywhere and cannot sign in. Their past collections stay in the records.'
            : 'They will be able to sign in again with their existing password.'}
        </p>
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button type="button" className={deactivate ? 'ghost danger' : 'solid'} disabled={busy} onClick={() => void confirm()}>
            {busy ? 'Saving…' : deactivate ? 'Deactivate' : 'Reactivate'}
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
    <Modal className="work-modal" title={'Delete ' + member.name + '?'} close={() => !busy && close()}>
      <div className="work-form">
        <p className="muted-note">
          This permanently removes the account. Use it for an account created by mistake. Staff who have boxes,
          collections or other records cannot be deleted. Deactivate them instead.
        </p>
        <Feedback text={error} />
        <div className="form-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button type="button" className="ghost danger" disabled={busy} onClick={() => void confirm()}>
            {busy ? 'Deleting…' : 'Delete permanently'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
