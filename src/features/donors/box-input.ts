import { z } from 'zod'
export const boxInput = z.object({
  number: z.coerce.number().int().min(1).max(2147483647),
  placeType: z
    .string()
    .trim()
    .regex(/^[A-Z0-9_]{1,20}$/),
  line: z.string().trim().min(1).max(200),
  area: z.string().trim().min(1).max(80),
  areaType: z.enum(['INSIDE_MOHALLA', 'OUTSIDE_MOHALLA']),
})
export type BoxInput = z.output<typeof boxInput>
export function readBoxes(form: FormData) {
  return form
    .getAll('boxType')
    .map((placeType, i) =>
      boxInput.parse({
        placeType,
        number: form.get('boxNumber'),
        area: form.getAll('boxArea')[i],
        line: form.getAll('boxAddress')[i],
        areaType: form.getAll('areaType')[i],
      }),
    )
}
