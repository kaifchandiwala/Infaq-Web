'use client'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import {
  ArrowRight,
  Eye,
  EyeOff,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  Phone,
  ShieldCheck,
  CircleAlert,
} from 'lucide-react'
import { LanguageChoice, useT } from '@/i18n/provider'
import { signIn } from './actions'

const tenDigits = (value: string) =>
  value
    .replace(/[\s()-]/g, '')
    .replace(/^\+91/, '')
    .replace(/\D/g, '')
    .slice(0, 10)

export function StaffSignIn({
  notice,
  allowPreview,
  destination,
}: {
  notice?: string
  allowPreview: boolean
  destination?: string
}) {
  const t = useT()
  const [error, submit, pending] = useActionState(signIn, '')
  const [visible, setVisible] = useState(false)
  // The field keeps its own value, so digits typed or filled in before the page is ready stay.
  const [mobile, setMobile] = useState('')
  const [invalid, setInvalid] = useState('')
  return (
    <section className="login-body" aria-labelledby="login-title">
      <div className="login-inner">
        <div className="login-eyebrow">
          <ShieldCheck size={17} /> {t('Infaq Admin')}
        </div>
        <h1 id="login-title">{t('Staff sign in')}</h1>
        <p className="login-intro">{t('Enter your registered mobile number and password.')}</p>
        <form
          action={submit}
          aria-busy={pending}
          onSubmit={(event) => {
            if (pending) {
              event.preventDefault()
              return
            }
            const field = event.currentTarget.querySelector<HTMLInputElement>('#mobile')!
            const typed = tenDigits(field.value)
            if (!/^[6-9][0-9]{9}$/.test(typed)) {
              event.preventDefault()
              setInvalid('Enter a 10-digit mobile number starting with 6, 7, 8 or 9.')
              field.focus()
              return
            }
            field.value = typed
            setMobile(typed)
            setVisible(false)
          }}
        >
          {destination && <input type="hidden" name="next" value={destination} />}
          <div>
            <label htmlFor="mobile">{t('Mobile number')}</label>
            <div className="login-field">
              <Phone size={18} aria-hidden="true" />
              <span aria-hidden="true">+91</span>
              <input
                id="mobile"
                name="mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="username"
                placeholder={t('10-digit mobile number')}
                required
                readOnly={pending}
                defaultValue={mobile}
                aria-invalid={!!invalid}
                aria-describedby={invalid ? 'mobile-error' : undefined}
                onChange={(event) => {
                  const cleaned = tenDigits(event.target.value)
                  if (cleaned !== event.target.value) event.target.value = cleaned
                  setInvalid('')
                }}
              />
            </div>
            {invalid && (
              <p id="mobile-error" role="alert" className="login-invalid">
                {t(invalid)}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="staff-password">{t('Password')}</label>
            <div className="login-field">
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                id="staff-password"
                type={visible ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                required
                maxLength={128}
                readOnly={pending}
                placeholder={t('Enter your password')}
              />
              <button
                type="button"
                aria-label={t(visible ? 'Hide password' : 'Show password')}
                disabled={pending}
                onClick={() => setVisible(!visible)}
              >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>
          {!pending && !invalid && (error || notice) && (
            <p
              role={error ? 'alert' : 'status'}
              className={error ? 'login-notice error' : 'login-notice'}
            >
              {error ? <CircleAlert size={17} /> : <ShieldCheck size={17} />}
              {t.message(error || notice!)}
            </p>
          )}
          <button className="login-submit" type="submit" disabled={pending}>
            {pending ? (
              <>
                <LoaderCircle className="animate-spin" size={19} />
                {t('Signing in…')}
              </>
            ) : (
              <>
                {t('Sign in')}
                <ArrowRight size={19} />
              </>
            )}
          </button>
        </form>
        <LanguageChoice />
        {allowPreview && (
          <Link className="login-preview" href="/?preview=1" replace>
            <LayoutDashboard size={16} />
            {t('View sample dashboard')}
          </Link>
        )}
      </div>
    </section>
  )
}
