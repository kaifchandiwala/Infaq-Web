'use client'
import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Eye, EyeOff, KeyRound, UserRound } from 'lucide-react'
import { PortalFrame, usePortalExit } from '@/components/layout/portal'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { phone } from '@/components/ui/live-page'
import { LoadFailed } from '@/components/ui/states'
import { LanguageChoice, useT } from '@/i18n/provider'
import { initials } from '@/lib/format'
import { accessGuide, roleGuide, strongEnough } from '@/lib/roles'
import { changePassword, loadProfile, type Me } from './actions'

export function ProfileApp({ sample }: { sample: Me | null }) {
  const t = useT()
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
  const access = accessGuide.filter((a) => me.permissions.includes(a.key))

  return (
    <PortalFrame user={me} preview={preview} logout={logout}>
      <main className="work-page">
        <div className="split-grid">
          <section className="card" aria-labelledby="profile-title">
            <h2 id="profile-title">
              <UserRound /> {t('Account')}
            </h2>
            <div className="profile-head">
              <b aria-hidden="true">{initials(me.name)}</b>
              <div>
                <strong>{me.name}</strong>
                <div className="pills">
                  {mine.map((r) => (
                    <span key={r.key} className="pill" data-tone="good">
                      {t(r.name)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <dl className="detail-list">
              <div>
                <dt>{t('Mobile number')}</dt>
                <dd>{phone(me.mobile)}</dd>
              </div>
              <div>
                <dt>{t('Status')}</dt>
                <dd>{t('Active')}</dd>
              </div>
              <div>
                <dt>{t('Language')}</dt>
                <dd>
                  <LanguageChoice />
                </dd>
              </div>
            </dl>
            <p className="muted-note">
              {t('Only an Administrator can change your name, roles or access.')}
            </p>
            <div>
              <h3 className="muted-note">{t('You can:')}</h3>
              <ul className="can-list">
                {[
                  ...(me.roles.collector ? roleGuide[2].can.slice(access.length ? 1 : 0) : []),
                  ...access.map((a) => a.name),
                ].map((text) => (
                  <li key={text}>
                    <Check aria-hidden="true" />
                    {t(text)}
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <PasswordCard preview={preview} />
        </div>
      </main>
    </PortalFrame>
  )
}

function PasswordCard({ preview }: { preview: boolean }) {
  const t = useT()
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
    if (next === current)
      return setMessage({ good: false, text: 'Choose a password different from the current one.' })
    if (next !== confirm) return setMessage({ good: false, text: 'The new passwords do not match.' })
    setBusy(true)
    setMessage(null)
    try {
      const result = preview
        ? { ok: true as const }
        : await changePassword({ currentPassword: current, newPassword: next })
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
      setMessage({
        good: false,
        text: 'Could not confirm the change. Try signing in with your new password.',
      })
    } finally {
      setBusy(false)
    }
  }

  const type = show ? 'text' : 'password'
  return (
    <section className="card" aria-labelledby="password-title">
      <h2 id="password-title">
        <KeyRound /> {t('Change password')}
      </h2>
      <form className="work-form" onSubmit={submit}>
        <label>
          {t('Current password')}
          <input
            placeholder={t('Enter current password')}
            type={type}
            autoComplete="current-password"
            value={current}
            disabled={busy}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
        <label>
          {t('New password')} <small>{t('At least 10 characters, with letters and numbers')}</small>
          <input
            placeholder={t('Enter new password')}
            type={type}
            autoComplete="new-password"
            value={next}
            disabled={busy}
            onChange={(e) => setNext(e.target.value)}
          />
        </label>
        <label>
          {t('Confirm new password')}
          <input
            placeholder={t('Enter new password again')}
            type={type}
            autoComplete="new-password"
            value={confirm}
            disabled={busy}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>
        <button type="button" className="link-btn" onClick={() => setShow(!show)}>
          {show ? <EyeOff size={14} className="inline" /> : <Eye size={14} className="inline" />}{' '}
          {t(show ? 'Hide passwords' : 'Show passwords')}
        </button>
        {message && (
          <p
            className="feedback"
            data-tone={message.good ? 'good' : undefined}
            role={message.good ? 'status' : 'alert'}
          >
            {t.message(message.text)}
          </p>
        )}
        <div className="form-buttons">
          <button className="solid" disabled={busy}>
            {t(busy ? 'Saving…' : 'Change password')}
          </button>
        </div>
      </form>
    </section>
  )
}
