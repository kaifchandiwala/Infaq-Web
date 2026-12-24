'use client'
import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Eye, EyeOff, KeyRound, UserRound } from 'lucide-react'
import { PortalFrame, usePortalExit } from '@/components/layout/portal'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { LoadFailed } from '@/components/ui/states'
import { initials } from '@/lib/format'
import { roleGuide, strongEnough } from '@/lib/roles'
import { changePassword, loadProfile, type Me } from './actions'

const phone = (m: string) => (m.length === 10 ? '+91 ' + m.slice(0, 5) + ' ' + m.slice(5) : m)

export function ProfileApp({ sample }: { sample: Me | null }) {
  const preview = !!sample
  const { exit, logout } = usePortalExit(preview)
  const query = useQuery({
    queryKey: ['profile', preview],
    retry: false,
    queryFn: async () => (sample ? { ok: true as const, data: sample } : loadProfile()),
  })

  if (exit) return exit
  const result = query.data
  if (!result) return <DashboardLoader label="Loading profile…" />
  if (!result.ok) return <LoadFailed message={result.message} retry={() => query.refetch()} />
  const me = result.data
  const mine = roleGuide.filter((r) => me.roles[r.key])

  return (
    <PortalFrame user={me} preview={preview} logout={logout}>
      <main className="work-page">
        <div className="split-grid">
          <section className="card" aria-labelledby="profile-title">
            <h2 id="profile-title">
              <UserRound /> Account
            </h2>
            <div className="profile-head">
              <b aria-hidden="true">{initials(me.name)}</b>
              <div>
                <strong>{me.name}</strong>
                <div className="pills">
                  {mine.map((r) => (
                    <span key={r.key} className="pill" data-tone="good">
                      {r.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <dl className="detail-list">
              <div>
                <dt>Mobile number</dt>
                <dd>{phone(me.mobile)}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>Active</dd>
              </div>
            </dl>
            <p className="muted-note">
              Only an Administrator can change your name, mobile number or roles.
            </p>
            {mine.map((r) => (
              <div key={r.key}>
                <h3 className="muted-note">As {r.name} you can:</h3>
                <ul className="can-list">
                  {r.can.map((c) => (
                    <li key={c}>
                      <Check aria-hidden="true" />
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
          <PasswordCard preview={preview} />
        </div>
      </main>
    </PortalFrame>
  )
}

function PasswordCard({ preview }: { preview: boolean }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ good: boolean; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!current) return setMessage({ good: false, text: 'Enter your current password.' })
    if (!strongEnough(next))
      return setMessage({ good: false, text: 'Use at least 10 characters with letters and numbers.' })
    if (next === current) return setMessage({ good: false, text: 'Choose a password different from the current one.' })
    if (next !== confirm) return setMessage({ good: false, text: 'The new passwords do not match.' })
    setBusy(true)
    setMessage(null)
    try {
      const result = preview ? { ok: true as const } : await changePassword({ currentPassword: current, newPassword: next })
      if (result.ok) {
        setCurrent('')
        setNext('')
        setConfirm('')
        setMessage({
          good: true,
          text: preview
            ? 'Sample only. Nothing was changed.'
            : 'Password changed. You were signed out on your other devices.',
        })
      } else setMessage({ good: false, text: result.message })
    } catch {
      setMessage({ good: false, text: 'Could not confirm the change. Try signing in with your new password.' })
    } finally {
      setBusy(false)
    }
  }

  const type = show ? 'text' : 'password'
  return (
    <section className="card" aria-labelledby="password-title">
      <h2 id="password-title">
        <KeyRound /> Change password
      </h2>
      <form className="work-form" onSubmit={submit}>
        <label>
          Current password
          <input
            type={type}
            autoComplete="current-password"
            value={current}
            disabled={busy}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
        <label>
          New password <small>At least 10 characters, with letters and numbers</small>
          <input
            type={type}
            autoComplete="new-password"
            value={next}
            disabled={busy}
            onChange={(e) => setNext(e.target.value)}
          />
        </label>
        <label>
          Confirm new password
          <input
            type={type}
            autoComplete="new-password"
            value={confirm}
            disabled={busy}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        <button type="button" className="link-btn" onClick={() => setShow(!show)}>
          {show ? <EyeOff size={14} className="inline" /> : <Eye size={14} className="inline" />}{' '}
          {show ? 'Hide passwords' : 'Show passwords'}
        </button>
        {message && (
          <p className="feedback" data-tone={message.good ? 'good' : undefined} role={message.good ? 'status' : 'alert'}>
            {message.text}
          </p>
        )}
        <div className="form-buttons">
          <button className="solid" disabled={busy}>
            {busy ? 'Saving…' : 'Change password'}
          </button>
        </div>
      </form>
    </section>
  )
}
