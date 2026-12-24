import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { gallaTypes, attachGalla } from './actions'
import { type BoxInput } from './box-input'
import type { Donor, Sample, Summary } from './model'
export type Box = Summary['gallas'][number]
export function BoxFields({
  preview,
  number,
  actor,
}: {
  preview: boolean
  number?: string
  actor: string
}) {
  const [rows, setRows] = useState([0])
  const types = useQuery({
    queryKey: ['galla-types', actor],
    queryFn: () => gallaTypes(actor),
    enabled: !preview,
    retry: false,
  })
  const choices = preview ? ['HOME', 'SHOP', 'OFFICE', 'OTHER'] : types.data?.ok ? types.data.data : []
  return (
    <fieldset className="box-fields">
      <legend>Assigned Gallas</legend>
      <label>
        Galla number
        <input
          name="boxNumber"
          type="number"
          min="1"
          max="2147483647"
          required
          defaultValue={number}
          readOnly={!!number}
        />
      </label>
      {rows.map((key, index) => (
        <div className="box-fields-row" key={key}>
          <label>
            Galla type
            <select required name="boxType" defaultValue="">
              <option value="">Choose type</option>
              {choices.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </label>
          <label>
            Area
            <input required name="boxArea" maxLength={80} />
          </label>
          <label>
            Address
            <input required name="boxAddress" maxLength={200} />
          </label>
          <label>
            Location
            <select name="areaType">
              <option value="INSIDE_MOHALLA">Inside mohalla</option>
              <option value="OUTSIDE_MOHALLA">Outside mohalla</option>
            </select>
          </label>
          {index > 0 && (
            <button type="button" onClick={() => setRows(rows.filter((k) => k !== key))}>
              Remove Galla
            </button>
          )}
        </div>
      ))}
      {!preview && !choices.length && (
        <p>
          {types.isPending ? 'Loading types…' : 'Galla types unavailable.'}{' '}
          <button type="button" onClick={() => types.refetch()}>
            Retry
          </button>
        </p>
      )}
      <button
        className="directory-btn"
        type="button"
        onClick={() => setRows([...rows, Math.max(...rows) + 1])}
      >
        + Add another Galla
      </button>
    </fieldset>
  )
}
export async function saveBoxes(donor: Donor, boxes: BoxInput[], sample: Sample | null, actor: string) {
  const saved: Box[] = []
  let error = ''
  for (const box of boxes) {
    const displayCode = box.number + '/' + box.placeType
    try {
      if (sample) {
        if (
          Object.values(sample.summaries).some((s) =>
            s.gallas.some((g) => g.displayCode === displayCode),
          ) ||
          saved.some((g) => g.displayCode === displayCode)
        ) {
          error = displayCode + ' is already assigned.'
          break
        }
        saved.push({
          id: 'sample-' + Math.random().toString(16).slice(2),
          displayCode,
          area: box.area,
          collectorName: null,
        })
      } else {
        const res = await attachGalla(donor.id, donor.name, box, actor)
        if (!res.ok) {
          error = displayCode + ' — ' + res.message
          break
        }
        saved.push(res.data)
      }
    } catch {
      error = 'Check the donor’s assigned Gallas before retrying.'
      break
    }
  }
  return { saved, error }
}
