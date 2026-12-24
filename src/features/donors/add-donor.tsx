import { useState, useRef, type FormEvent } from 'react'
import { CheckCircle2, LoaderCircle, Plus, UserRound, UserRoundPlus, ShieldCheck } from 'lucide-react'
import { Modal } from '@/components/ui/dialog'
import { createDonor } from './actions'
import { registration, type Sample, formatMobile, type Donor } from './model'

import { BoxFields, saveBoxes, type Box } from './box-fields'
import { readBoxes, type BoxInput } from './box-input'
type Props = {
  actor: string
  sample: Sample | null
  added: (donor: Donor, boxes: Box[]) => void
  close: () => void
}
export function AddDonor({ actor, sample, added, close }: Props) {
  const [busy, setBusy] = useState(false)
  const submitting = useRef(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string, string>>({})
  const [success, setSuccess] = useState<{ name: string; mobile: string; pin: string } | null>(null)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    const form = event.currentTarget
    const values = new FormData(form)
    const phone = (name: string) =>
      String(values.get(name) ?? '')
        .trim()
        .replace(/[\s()-]/g, '')
        .replace(/^\+91/, '')
    const result = registration.safeParse({
      name: values.get('name'),
      mobile: phone('mobile'),
      altMobile: phone('altMobile') || null,
      preferredLanguage: 'hi',
    })
    setError('')
    if (!result.success) {
      const errors = Object.fromEntries(
        result.error.issues.map((issue) => [issue.path[0], issue.message]),
      )
      setFields(errors)
      form
        .querySelector<HTMLInputElement>('[name="' + String(result.error.issues[0].path[0]) + '"]')
        ?.focus()
      return
    }
    setFields({})
    const input = result.data
    function duplicate() {
      setFields({ mobile: 'A donor with this mobile number already exists.' })
      form.querySelector<HTMLInputElement>('[name="mobile"]')?.focus()
    }
    let boxes: BoxInput[]
    try {
      boxes = readBoxes(values)
      if (new Set(boxes.map((b) => b.placeType)).size !== boxes.length) throw Error()
    } catch {
      setError('Enter a valid Galla number, a different type for each Galla, and its area and address.')
      return
    }
    async function finish(donor: Donor, pin: string) {
      const { saved, error } = await saveBoxes(donor, boxes, sample, actor)
      setError(error)
      setSuccess({ name: donor.name, mobile: donor.mobile, pin })
      added({ ...donor, activeGallas: saved.length }, saved)
    }
    submitting.current = true
    setBusy(true)
    try {
      if (sample) {
        if (sample.donors.some((d) => d.mobile === input.mobile)) {
          duplicate()
          return
        }
        const donor: Donor = {
          ...input,
          id: 'sample-' + Math.random().toString(16).slice(2),
          status: 'ACTIVE',
          activeGallas: 0,
          createdAt: new Date().toISOString(),
          locked: false,
          mustChangePin: true,
        }
        await finish(donor, '4837')
      } else {
        const response = await createDonor(input, actor)
        if (!response.ok) {
          if (response.duplicate) duplicate()
          else setError(response.message)
          return
        }
        const { donor, temporaryPin } = response.data
        await finish(donor, temporaryPin)
      }
    } catch {
      setError('Could not confirm registration. Check the directory before trying again.')
    } finally {
      setBusy(false)
      submitting.current = false
    }
  }
  if (success)
    return (
      <Modal title="Donor added" close={close}>
        <div className="donor-success">
          {error && (
            <p role="alert">Donor registered. {error} Open this donor to add the remaining Gallas.</p>
          )}
          <CheckCircle2 size={40} />
          <h3>{success.name}</h3>
          <p>{formatMobile(success.mobile)}</p>
          <div className="donor-pin">
            <span>{sample ? 'Sample PIN' : 'Temporary PIN'}</span>
            <strong>{success.pin}</strong>
          </div>
          <p>
            {sample
              ? 'This example is only in this preview. No account was created.'
              : 'Share this PIN privately with the donor. It is shown only here and must be changed at first sign-in.'}
          </p>
          <button className="solid" onClick={close}>
            Done
          </button>
        </div>
      </Modal>
    )
  return (
    <Modal
      className="add-donor-modal"
      title={
        <>
          <span>
            <UserRoundPlus size={22} />
          </span>
          Add Donor
        </>
      }
      description={
        sample
          ? 'Preview only. Changes clear when you leave or refresh.'
          : 'Register a donor for access to the Infaq app.'
      }
      close={() => {
        if (!busy) close()
      }}
    >
      <form className="donor-form" onSubmit={submit} noValidate autoComplete="off" aria-busy={busy}>
        {(
          [
            ['name', 'Full name', 'Enter full name'],
            ['mobile', 'Mobile number', '10-digit number'],
            ['altMobile', 'Alternate mobile', '10-digit number'],
          ] as const
        ).map(([name, label, placeholder]) => (
          <div key={name} className={name === 'name' ? undefined : 'phone-field'}>
            <label htmlFor={'new-' + name}>
              {label}
              {name === 'altMobile' && <small> (optional)</small>}
            </label>
            <div className="donor-control">
              {name === 'name' ? <UserRound size={17} /> : <span>+91</span>}
              <input
                name={name}
                id={'new-' + name}
                type={name === 'name' ? 'text' : 'tel'}
                maxLength={name === 'name' ? 100 : 20}
                placeholder={placeholder}
                required={name !== 'altMobile'}
                readOnly={busy}
                aria-invalid={!!fields[name]}
                aria-describedby={fields[name] ? name + '-err' : undefined}
                onChange={(event) => {
                  if (name !== 'name') {
                    event.target.value = event.target.value.replace(/^\s*\+91\s*/, '')
                  }
                  if (fields[name]) setFields({ ...fields, [name]: '' })
                }}
              />
            </div>
            {fields[name] && (
              <p role="alert" id={name + '-err'}>
                {fields[name]}
              </p>
            )}
          </div>
        ))}
        <BoxFields actor={actor} preview={!!sample} />
        <div className="donor-tip">
          <ShieldCheck size={19} />
          <span>
            {sample
              ? 'A sample PIN will appear after you add the donor.'
              : 'The temporary PIN appears only once. Share it privately with the donor.'}
          </span>
        </div>
        {error && <p role="alert">{error}</p>}
        <div className="donor-buttons">
          <button type="button" className="directory-btn" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button className="solid" type="submit" disabled={busy}>
            {busy ? <LoaderCircle className="animate-spin" /> : <Plus />}
            {busy ? 'Adding…' : 'Add Donor'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
