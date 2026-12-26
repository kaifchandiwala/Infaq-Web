'use client'
import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Modal } from '@/components/ui/dialog'
import { Feedback, phone, useSubmit } from '@/components/ui/live-page'
import type { Staff } from '@/features/dashboard/model'
import { useT } from '@/i18n/provider'
import { rupees } from '@/lib/format'
import { can } from '@/lib/routes'
import {
  findDonors,
  gallaDetail,
  retireGalla,
  transferGalla,
  updateGalla,
  type Galla,
  type GallaType,
  type Person,
} from './actions'
import { gallaState, typeName } from './gallas-app'

type Mode = 'detail' | 'edit' | 'transfer' | 'close'
type Props = {
  galla: Galla
  user: Staff
  types: GallaType[]
  collectors: Person[]
  close: () => void
  changed: (text: string) => void
}
const visitText = { COLLECTED: 'Collected', EMPTY: 'Empty', CLOSED: 'Closed' } as const

export function GallaDialog(props: Props) {
  const t = useT()
  const [mode, setMode] = useState<Mode>('detail')
  const { galla: g } = props
  const titles: Record<Mode, string> = {
    detail: t('Galla {code}', { code: g.displayCode }),
    edit: t('Edit {code}', { code: g.displayCode }),
    transfer: t('Give {code} to another donor', { code: g.displayCode }),
    close: t('Close {code}', { code: g.displayCode }),
  }
  const back = () => setMode('detail')
  return (
    <Modal
      className="work-modal"
      title={titles[mode]}
      description={g.donorName + ' · ' + g.address.area}
      close={props.close}
    >
      {mode === 'detail' && <Detail {...props} open={setMode} />}
      {mode === 'edit' && <Edit {...props} back={back} />}
      {mode === 'transfer' && <Transfer {...props} back={back} />}
      {mode === 'close' && <Close {...props} back={back} />}
    </Modal>
  )
}

function Detail({ galla: g, user, types, open }: Props & { open: (mode: Mode) => void }) {
  const t = useT()
  const query = useQuery({
    queryKey: ['galla', g.id],
    queryFn: () => gallaDetail(g.id),
    retry: false,
    gcTime: 0,
  })
  const more = query.data?.ok ? query.data.data : null
  const a = g.address
  const manage = can(user, 'MANAGE_DONORS')
  const assign = can(user, 'ASSIGN_GALLAS')
  const state = gallaState[g.status]
  return (
    <div className="work-form">
      <div className="pills">
        <span className="pill" data-tone={state.tone}>
          {t(state.text)}
        </span>
        <span className="pill">{typeName(types, g.placeType, t)}</span>
        <span className="pill">
          {t(a.areaType === 'INSIDE_MOHALLA' ? 'Inside mohalla' : 'Outside mohalla')}
        </span>
      </div>
      <dl className="detail-list">
        <div>
          <dt>{t('Donor')}</dt>
          <dd>
            {g.donorName}
            <a className="cell-sub underline" href={'tel:+91' + g.donorMobile}>
              {phone(g.donorMobile)}
            </a>
          </dd>
        </div>
        {g.holderName !== g.donorName && (
          <div>
            <dt>{t('Kept by')}</dt>
            <dd>{g.holderName}</dd>
          </div>
        )}
        <div>
          <dt>{t('Address')}</dt>
          <dd>{[a.line, a.landmark, a.area, a.city, a.pincode].filter(Boolean).join(', ')}</dd>
        </div>
        <div>
          <dt>{t('Collector')}</dt>
          <dd>{g.collectorName ?? t('Not assigned')}</dd>
        </div>
        <div>
          <dt>{t('Given on')}</dt>
          <dd>{t.date(g.issuedOn)}</dd>
        </div>
        {g.retiredOn && (
          <div>
            <dt>{t('Closed on')}</dt>
            <dd>
              {t.date(g.retiredOn)}
              {g.replacedBy && (
                <span className="cell-sub">{t('Now {code}', { code: g.replacedBy.displayCode })}</span>
              )}
            </dd>
          </div>
        )}
        {more && (
          <div>
            <dt>{t('This year')}</dt>
            <dd>{rupees(more.stats.yearTotal)}</dd>
          </div>
        )}
      </dl>
      {more ? (
        <div className="info pick-list">
          {more.collections.slice(0, 12).map((c) => (
            <p key={c.id}>
              {t.period(c.month)}
              <b>{c.status === 'COLLECTED' ? rupees(c.totalAmount) : t(visitText[c.status])}</b>
            </p>
          ))}
          {!more.collections.length && <p>{t('No entries yet.')}</p>}
        </div>
      ) : (
        <p className="muted-note" role="status">
          {query.data?.ok === false ? t.message(query.data.message) : t('Loading history…')}
        </p>
      )}
      {g.status === 'ACTIVE' && (manage || assign) && (
        <div className="form-buttons">
          {manage && (
            <>
              <button type="button" className="ghost danger" onClick={() => open('close')}>
                {t('Returned, lost or replaced')}
              </button>
              <button type="button" className="ghost" onClick={() => open('transfer')}>
                {t('Give to another donor')}
              </button>
            </>
          )}
          <button type="button" className="solid" onClick={() => open('edit')}>
            {t(manage ? 'Edit' : 'Change collector')}
          </button>
        </div>
      )}
    </div>
  )
}

function Buttons({
  busy,
  back,
  save,
  danger,
  disabled,
}: {
  busy: boolean
  back: () => void
  save: string
  danger?: boolean
  disabled?: boolean
}) {
  const t = useT()
  return (
    <div className="form-buttons">
      <button type="button" className="ghost" disabled={busy} onClick={back}>
        {t('Back')}
      </button>
      <button className={danger ? 'ghost danger' : 'solid'} disabled={busy || disabled}>
        {busy ? t('Saving…') : save}
      </button>
    </div>
  )
}

function Edit({ galla: g, user, types, collectors, back, changed }: Props & { back: () => void }) {
  const t = useT()
  const { busy, error, setError, run } = useSubmit()
  const manage = can(user, 'MANAGE_DONORS')
  const assign = can(user, 'ASSIGN_GALLAS')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim()
    if (manage && (!text('holderName') || !text('line') || !text('area')))
      return setError('Enter the name, the address and the area.')
    if (manage && text('pincode') && !/^\d{6}$/.test(text('pincode')))
      return setError('A PIN code has 6 digits.')
    const collectorId = text('collectorId') || null
    void run(
      () =>
        updateGalla(g.id, {
          ...(manage && {
            holderName: text('holderName'),
            placeType: text('placeType'),
            address: {
              line: text('line'),
              landmark: text('landmark'),
              area: text('area'),
              areaType: text('areaType') as Galla['address']['areaType'],
              city: text('city'),
              pincode: text('pincode'),
            },
          }),
          ...(assign && (!manage || collectorId !== g.collectorId) && { collectorId }),
        }),
      () => changed(t('Saved Galla {code}.', { code: g.displayCode })),
    )
  }
  const a = g.address
  // The current choice stays in the list even when it is switched off or inactive now.
  const typeList = types.filter((x) => x.active || x.code === g.placeType)
  const people =
    g.collectorId && !collectors.some((c) => c.id === g.collectorId)
      ? [{ id: g.collectorId, name: g.collectorName ?? '' }, ...collectors]
      : collectors
  return (
    <form className="work-form" onSubmit={submit}>
      {assign && (
        <label>
          {t('Collector')}
          <select name="collectorId" disabled={busy} defaultValue={g.collectorId ?? ''}>
            <option value="">{t('Not assigned')}</option>
            {people.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {manage && (
        <>
          <label>
            {t('Kept by')}
            <input
              placeholder={t('Enter the name of the person keeping it')}
              name="holderName"
              maxLength={120}
              disabled={busy}
              defaultValue={g.holderName}
            />
          </label>
          <div className="two">
            <label>
              {t('Galla type')}
              <select name="placeType" disabled={busy} defaultValue={g.placeType}>
                {typeList.map((x) => (
                  <option key={x.code} value={x.code}>
                    {t.label(x.labels, x.code)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Location')}
              <select name="areaType" disabled={busy} defaultValue={a.areaType}>
                <option value="INSIDE_MOHALLA">{t('Inside mohalla')}</option>
                <option value="OUTSIDE_MOHALLA">{t('Outside mohalla')}</option>
              </select>
            </label>
          </div>
          <label>
            {t('Address')}
            <input
              placeholder={t('House or shop number, street')}
              name="line"
              maxLength={200}
              disabled={busy}
              defaultValue={a.line}
            />
          </label>
          <div className="two">
            <label>
              {t('Area')}
              <input
                placeholder={t('e.g. Salabatpura')}
                name="area"
                maxLength={80}
                disabled={busy}
                defaultValue={a.area}
              />
            </label>
            <label>
              {t('Landmark (optional)')}
              <input
                placeholder={t('e.g. Near the masjid')}
                name="landmark"
                maxLength={120}
                disabled={busy}
                defaultValue={a.landmark ?? ''}
              />
            </label>
            <label>
              {t('City (optional)')}
              <input
                placeholder={t('e.g. Surat')}
                name="city"
                maxLength={60}
                disabled={busy}
                defaultValue={a.city ?? ''}
              />
            </label>
            <label>
              {t('PIN code (optional)')}
              <input
                placeholder={t('6-digit PIN code')}
                name="pincode"
                inputMode="numeric"
                maxLength={6}
                disabled={busy}
                defaultValue={a.pincode ?? ''}
              />
            </label>
          </div>
        </>
      )}
      <Feedback text={error} />
      <Buttons busy={busy} back={back} save={t('Save changes')} />
    </form>
  )
}

function Transfer({ galla: g, back, changed }: Props & { back: () => void }) {
  const t = useT()
  const { busy, error, run } = useSubmit()
  const [q, setQ] = useState('')
  const [donor, setDonor] = useState<{ id: string; name: string } | null>(null)
  const search = q.trim()
  const found = useQuery({
    queryKey: ['find-donors', search],
    queryFn: () => findDonors(search),
    enabled: search.length > 1 && !donor,
    retry: false,
    gcTime: 0,
  })
  const donors = found.data?.ok ? found.data.data.filter((d) => d.id !== g.donorId) : []
  return (
    <form
      className="work-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (donor)
          void run(
            () => transferGalla(g.id, donor.id),
            (saved) =>
              changed(
                t('{old} is closed. {name} now has {code}. Change the sticker.', {
                  old: g.displayCode,
                  name: saved.galla.donorName,
                  code: saved.galla.displayCode,
                }),
              ),
          )
      }}
    >
      <p className="muted-note">
        {t(
          'The old code closes and the new donor gets their own code. Old entries stay with {name}. A donor must be registered first.',
          { name: g.donorName },
        )}
      </p>
      <label>
        {t('New donor')}
        <input
          type="search"
          autoComplete="off"
          placeholder={t('Name, mobile or Galla number')}
          value={donor ? donor.name : q}
          disabled={busy}
          onChange={(e) => {
            setDonor(null)
            setQ(e.target.value)
          }}
        />
      </label>
      {!donor && search.length > 1 && (
        <div className="info pick-list">
          {donors.map((d) => (
            <button type="button" key={d.id} onClick={() => setDonor(d)}>
              {d.name}
              <b>{d.number ? t('No. {code}', { code: d.number }) : phone(d.mobile)}</b>
            </button>
          ))}
          {!donors.length && (
            <p>
              {found.data?.ok === false
                ? t.message(found.data.message)
                : t(found.isPending ? 'Searching…' : 'No active donor found.')}
            </p>
          )}
        </div>
      )}
      <Feedback text={error} />
      <Buttons busy={busy} back={back} disabled={!donor} save={t('Give this Galla')} />
    </form>
  )
}

const endings = [
  [
    'REPLACED',
    'Give a new box',
    'The box is lost or broken and the donor gets a new one. It keeps the same code.',
  ],
  ['RETURNED', 'Returned', 'The donor gave the box back and does not want one any more.'],
  ['LOST', 'Lost', 'The box is lost and no new one is given.'],
] as const

function Close({ galla: g, back, changed }: Props & { back: () => void }) {
  const t = useT()
  const { busy, error, run } = useSubmit()
  const [status, setStatus] = useState<(typeof endings)[number][0]>('REPLACED')
  return (
    <form
      className="work-form"
      onSubmit={(e) => {
        e.preventDefault()
        void run(
          () => retireGalla(g.id, status),
          ({ replacedBy }) =>
            changed(
              replacedBy
                ? t('{old} is closed. The new box is {code}.', {
                    old: g.displayCode,
                    code: replacedBy.displayCode,
                  })
                : t('{old} is closed.', { old: g.displayCode }),
            ),
        )
      }}
    >
      <fieldset>
        <legend>{t('What happened?')}</legend>
        {endings.map(([key, name, note]) => (
          <label key={key} className="check">
            <input
              type="radio"
              name="ending"
              checked={status === key}
              disabled={busy}
              onChange={() => setStatus(key)}
            />
            <span>
              {t(name)}
              <small>{t(note)}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="muted-note">{t('This cannot be undone. Old entries stay in the records.')}</p>
      <Feedback text={error} />
      <Buttons busy={busy} back={back} danger save={t('Close {code}', { code: g.displayCode })} />
    </form>
  )
}
