import { useRef, useState, type FormEvent } from 'react'
import { Modal } from '@/components/ui/dialog'
import { languages, registration, type Donor, formatMobile } from './model'
import { updateDonor, deactivateDonor, reactivateDonor } from './actions'

export type Change = { mode: 'edit' | 'deactivate' | 'activate'; donor: Donor }
type Props = {
  change: Change
  preview: boolean
  actor: string
  close: () => void
  saved: (d: Donor) => void
}
export function DonorChange({ change: { mode, donor }, preview, actor, close, saved }: Props) {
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
        const parsed = registration
          .omit({ mobile: true })
          .safeParse({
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
        const result = activate ? await reactivateDonor(donor.id, actor) : await deactivateDonor(donor.id, actor)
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
      title={edit ? 'Edit donor' : activate ? 'Activate donor' : 'Deactivate donor'}
      description={donor.name + ' · ' + formatMobile(donor.mobile)}
      close={() => {
        if (!pending.current) close()
      }}
    >
      <form onSubmit={submit} aria-busy={busy}>
        {edit ? (
          <fieldset disabled={busy}>
            <label>
              Full name
              <input required maxLength={100} name="name" defaultValue={donor.name} />
            </label>
            <label>
              Alternate mobile (optional)
              <input
                type="tel"
                name="altMobile"
                placeholder="10-digit number"
                defaultValue={donor.altMobile ?? ''}
              />
            </label>
            <label>
              Preferred language
              <select name="preferredLanguage" defaultValue={donor.preferredLanguage}>
                {Object.entries(languages).map(([key, text]) => (
                  <option key={key} value={key}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
        ) : (
          <p>
            {activate
              ? 'This will make the donor active again so new Gallas can be assigned to them.'
              : blocked
                ? 'Transfer or retire this donor’s active Gallas before deactivating the account.'
                : 'This will deactivate the account and end the donor’s sessions. Their collection history stays available, and you can activate them again later.'}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" className="directory-btn" disabled={busy} onClick={close}>
            {blocked ? 'Close' : 'Cancel'}
          </button>
          {!blocked && (
            <button disabled={busy} className={edit || activate ? 'solid' : 'solid danger'}>
              {busy ? 'Saving…' : edit ? 'Save changes' : activate ? 'Activate donor' : 'Deactivate donor'}
            </button>
          )}
        </footer>
      </form>
    </Modal>
  )
}
