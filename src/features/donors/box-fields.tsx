import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useT } from '@/i18n/provider'
import type { T } from '@/i18n/translate'
import { attachGalla, boxOptions } from './actions'
import { type BoxInput } from './box-input'
import type { Donor, GallaType, Sample, Summary } from './model'
export type Box = Summary['gallas'][number]

const sampleTypes: GallaType[] = [
  { code: 'HOME', labels: { en: 'Home', hi: 'घर' } },
  { code: 'SHOP', labels: { en: 'Shop', hi: 'दुकान' } },
  { code: 'OFFICE', labels: { en: 'Office', hi: 'ऑफ़िस' } },
  { code: 'OTHER', labels: { en: 'Other', hi: 'अन्य' } },
]
const sampleNext = (sample: Sample) => Math.max(66, ...sample.donors.map((d) => d.number ?? 0)) + 1

/** One donor has one number; each of their boxes has its own type: 25/Home, 25/Shop. */
export function BoxFields({
  sample,
  donor,
  actor,
}: {
  sample: Sample | null
  donor?: Donor
  actor: string
}) {
  const t = useT()
  const [rows, setRows] = useState([0])
  const options = useQuery({
    queryKey: ['box-options', actor, donor?.id],
    queryFn: () => boxOptions(donor?.id, actor),
    enabled: !sample,
    retry: false,
    gcTime: 0,
  })
  const live = options.data?.ok ? options.data.data : null
  const choices = sample ? sampleTypes : (live?.types ?? [])
  const next = sample ? sampleNext(sample) : live?.nextNumber
  const fixed = donor?.number ?? null
  return (
    <fieldset className="box-fields">
      <legend>{t('Assigned Gallas')}</legend>
      <label>
        {t('Galla number')}
        {/* Shown for information only: the server gives the number. */}
        <input readOnly tabIndex={-1} value={fixed ?? next ?? ''} placeholder={t('Automatic')} />
        <small className="muted-note">
          {fixed
            ? t('This donor keeps number {n}. Choose a type they do not have yet.', { n: fixed })
            : t('Given automatically.')}
        </small>
      </label>
      {rows.map((key, index) => (
        <div className="box-fields-row" key={key}>
          <div className="box-fields-head">
            <strong>
              <span>{index + 1}</span>
              {t('Galla')}
            </strong>
            {index > 0 && (
              <button
                type="button"
                aria-label={t('Remove Galla')}
                title={t('Remove Galla')}
                onClick={() => setRows(rows.filter((k) => k !== key))}
              >
                <Trash2 size={17} aria-hidden="true" />
              </button>
            )}
          </div>
          <label>
            {t('Galla type')}
            <select required name="boxType" defaultValue="">
              <option value="">{t('Choose type')}</option>
              {choices.map((type) => (
                <option key={type.code} value={type.code}>
                  {t.label(type.labels, type.code)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('Area')}
            <input placeholder={t('e.g. Salabatpura')} required name="boxArea" maxLength={80} />
          </label>
          <label>
            {t('Address')}
            <input
              placeholder={t('House or shop number, street')}
              required
              name="boxAddress"
              maxLength={200}
            />
          </label>
          <label>
            {t('Location')}
            <select name="areaType">
              <option value="INSIDE_MOHALLA">{t('Inside mohalla')}</option>
              <option value="OUTSIDE_MOHALLA">{t('Outside mohalla')}</option>
            </select>
          </label>
        </div>
      ))}
      {!sample && !choices.length && (
        <p>
          {t(options.isPending ? 'Loading types…' : 'Galla types unavailable.')}{' '}
          <button type="button" onClick={() => options.refetch()}>
            {t('Retry')}
          </button>
        </p>
      )}
      <button
        className="directory-btn"
        type="button"
        onClick={() => setRows([...rows, Math.max(...rows) + 1])}
      >
        {t('+ Add another Galla')}
      </button>
    </fieldset>
  )
}

/** Saves the boxes one after another, so the letters follow the order in the form. */
export async function saveBoxes(
  donor: Donor,
  boxes: BoxInput[],
  sample: Sample | null,
  actor: string,
  t: T,
) {
  const saved: Box[] = []
  let error = ''
  const owned = sample?.summaries[donor.id]?.gallas.length ?? 0
  const number = donor.number ?? boxes[0]?.number ?? (sample ? sampleNext(sample) : undefined)
  for (const [index, box] of boxes.entries()) {
    try {
      if (sample) {
        if (sample.donors.some((d) => d.id !== donor.id && d.number === number)) {
          error = t('Number {n} already belongs to another donor.', { n: number! })
          break
        }
        saved.push({
          id: 'sample-' + Math.random().toString(16).slice(2),
          displayCode: number + String.fromCharCode(65 + owned + index),
          area: box.area,
          collectorName: null,
        })
      } else {
        // After the first box the donor has a number, and the server keeps using it.
        const ask = index === 0 && donor.number === null ? box.number : undefined
        const res = await attachGalla(donor.id, donor.name, { ...box, number: ask }, actor)
        if (!res.ok) {
          error = t.message(res.message)
          break
        }
        saved.push(res.data)
      }
    } catch {
      error = t('Check the donor’s assigned Gallas before retrying.')
      break
    }
  }
  return { saved, error }
}
