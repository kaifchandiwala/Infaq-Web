import { useRef, useState, type FormEvent } from 'react'
import { Modal } from '@/components/ui/dialog'
import { useT } from '@/i18n/provider'
import { languages, registration, type Donor, formatMobile } from './model'
import { updateDonor, deactivateDonor, reactivateDonor, resetDonorPin } from './actions'

export type Change = { mode: 'edit' | 'deactivate' | 'activate' | 'pin'; donor: Donor }
type Props = {
  change: Change
  preview: boolean
  actor: string
  close: () => void
  saved: (d: Donor) => void
}
export function DonorChange(props: Props) {
  return props.change.mode === 'pin' ? <PinReset {...props} /> : <Details {...props} />
}

function PinReset({ change: { donor }, preview, actor, close, saved }: Props) {
  const t = useT()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const done = () => saved({ ...donor, mustChangePin: true, locked: false })
  async function reset() {
    setBusy(true)
    setError('')
    try {
      const result = preview ? { ok: true as const, data: '4837' } : await resetDonorPin(donor.id, actor)
      if (result.ok) setPin(result.data)
      else setError(result.message)
    } catch {
      setError('Could not confirm the change. Reset the PIN again to get a new one.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal
      className="donor-change"
      title={t('Reset PIN')}
      description={donor.name + ' · ' + formatMobile(donor.mobile)}
      close={() => {
        if (!busy) (pin ? done : close)()
      }}
    >
      {pin ? (
        <div className="donor-success">
          <div className="donor-pin">
            <span>{t(preview ? 'Sample PIN' : 'Temporary PIN')}</span>
            <strong>{pin}</strong>
          </div>
          <p>
            {t(
              'Share this PIN privately with the donor. It is shown only here and must be changed at first sign-in.',
            )}
          </p>
          <button className="solid" onClick={done}>
            {t('Done')}
          </button>
        </div>
      ) : (
        <form
          aria-busy={busy}
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy) void reset()
          }}
        >
          <p>
            {t(
              'The donor gets a new temporary PIN. The old PIN stops working and they are signed out everywhere.',
            )}
          </p>
          {error && <p role="alert">{t.message(error)}</p>}
          <footer>
            <button type="button" className="directory-btn" disabled={busy} onClick={close}>
              {t('Cancel')}
            </button>
            <button className="solid" disabled={busy}>
              {t(busy ? 'Saving…' : 'Reset PIN')}
            </button>
          </footer>
        </form>
      )}
    </Modal>
  )
}

function Details({ change: { mode, donor }, preview, actor, close, saved }: Props) {
  const t = useT()
  const edit = mode === 'edit'
  const activate = mode === 'activate'
  const blocked = mode === 'deactivate' && donor.activeGallas > 0
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (pending.current || blocked) return
    const form = new FormData(e.currentTarget)
    pending.current = true
    setBusy(true)
    setError('')
    try {
      if (edit) {
        const parsed = registration.omit({ mobile: true }).safeParse({
          name: form.get('name'),
          altMobile: String(form.get('altMobile') || '').trim() || null,
          preferredLanguage: form.get('preferredLanguage'),
        })
        if (!parsed.success) {
          setError(parsed.error.issues[0].message)
          return
        }
        if (preview) {
          saved({ ...donor, ...parsed.data })
          return
        }
        const result = await updateDonor(donor.id, parsed.data, actor)
        if (result.ok) saved(result.data)
        else setError(result.message)
      } else {
        if (preview) {
          saved({ ...donor, status: activate ? 'ACTIVE' : 'INACTIVE' })
          return
        }
        const result = activate
          ? await reactivateDonor(donor.id, actor)
          : await deactivateDonor(donor.id, actor)
        if (result.ok) saved(result.data)
        else setError(result.message)
      }
    } catch {
      setError('Could not confirm the change. Refresh the directory to check the donor.')
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return (
    <Modal
      className="donor-change"
      title={t(edit ? 'Edit donor' : activate ? 'Activate donor' : 'Deactivate donor')}
      description={donor.name + ' · ' + formatMobile(donor.mobile)}
      close={() => {
        if (!pending.current) close()
      }}
    >
      <form onSubmit={submit} aria-busy={busy}>
        {edit ? (
          <fieldset disabled={busy}>
            <label>
              {t('Full name')}
              <input
                placeholder={t('Enter full name')}
                required
                maxLength={100}
                name="name"
                defaultValue={donor.name}
              />
            </label>
            <label>
              {t('Alternate mobile')} {t('(optional)')}
              <input
                type="tel"
                name="altMobile"
                placeholder={t('10-digit number')}
                defaultValue={donor.altMobile ?? ''}
              />
            </label>
            <label>
              {t('Preferred language')}
              <select name="preferredLanguage" defaultValue={donor.preferredLanguage}>
                {Object.entries(languages).map(([key, text]) => (
                  <option key={key} value={key}>
                    {t(text)}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
        ) : (
          <p>
            {t(
              activate
                ? 'This will make the donor active again so new Gallas can be assigned to them.'
                : blocked
                  ? 'This donor still has active Gallas. Close them or give them to another donor on the Gallas page first.'
                  : 'This will deactivate the account and end the donor’s sessions. Their collection history stays available, and you can activate them again later.',
            )}
          </p>
        )}
        {error && <p role="alert">{t.message(error)}</p>}
        <footer>
          <button type="button" className="directory-btn" disabled={busy} onClick={close}>
            {t(blocked ? 'Close' : 'Cancel')}
          </button>
          {!blocked && (
            <button disabled={busy} className={edit || activate ? 'solid' : 'solid danger'}>
              {t(
                busy
                  ? 'Saving…'
                  : edit
                    ? 'Save changes'
                    : activate
                      ? 'Activate donor'
                      : 'Deactivate donor',
              )}
            </button>
          )}
        </footer>
      </form>
    </Modal>
  )
}
