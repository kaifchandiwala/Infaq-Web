'use server'
import { boxInput } from './box-input'
import { z } from 'zod'
import { redirect, RedirectType } from 'next/navigation'
import { clearSession, session, status } from '@/services/staff'
import { supervisor } from '@/features/dashboard/model'
import {
  pageSchema,
  createdSchema,
  donorSchema,
  filtersSchema,
  registration,
  type Result,
  type Summary,
} from './model'

type Session = NonNullable<Awaited<ReturnType<typeof session>>>
const denied = {
  ok: false,
  denied: true,
  message: 'Only Admin and Head accounts can manage donors.',
} as const
async function expired(): Promise<never> {
  await clearSession()
  redirect('/login?reason=expired&next=/donors', RedirectType.replace)
}
async function authorized<T>(
  run: (auth: Session) => Promise<T>,
  actor?: string,
  conflict?: string,
): Promise<Result<T>> {
  try {
    const auth = await session()
    if (!auth) return expired()
    if (!supervisor(auth.user) || (actor !== undefined && auth.user.id !== actor)) return denied
    return { ok: true, data: await run(auth) }
  } catch (error) {
    switch (status(error)) {
      case 401:
        return expired()
      case 403:
        return denied
      case 409:
        if (conflict) return { ok: false, message: conflict }
        return { ok: false, duplicate: true, message: 'A donor with this mobile number already exists.' }
      case 429:
        return { ok: false, message: 'Too many requests. Wait a moment and retry.' }
      case 400:
        return { ok: false, message: 'Check the information provided and try again.' }
      default:
        return { ok: false, message: 'The donor service is unavailable. Please try again.' }
    }
  }
}
export async function listDonors(input: unknown) {
  const params = filtersSchema.parse(input)
  return authorized(async ({ user, read }) => ({ user, ...(await read('donors', pageSchema, params)) }))
}
export async function createDonor(input: unknown, actor: string) {
  const donor = registration.parse(input)
  return authorized(({ post }) => post('donors', createdSchema, donor), actor)
}
const summarySchema = z.object({
  stats: z.object({ lifetimeTotal: z.number() }),
  gallas: z.array(
    z.object({
      id: z.string(),
      displayCode: z.string(),
      status: z.string(),
      isCurrentOwner: z.boolean(),
      area: z.string(),
      collectorName: z.string().nullable(),
    }),
  ),
})
export async function donorSummary(id: string, actor: string) {
  return authorized<Summary>(async ({ read }) => {
    const { stats, gallas } = await read('donors/' + z.uuid().parse(id), summarySchema)
    return {
      lifetimeTotal: stats.lifetimeTotal,
      gallas: gallas.filter((g) => g.status === 'ACTIVE' && g.isCurrentOwner),
    }
  }, actor)
}
const locationSchema = z.object({
  galla: z.object({
    donorId: z.string(),
    status: z.string(),
    address: z.object({
      line: z.string(),
      landmark: z.string().nullable(),
      area: z.string(),
      city: z.string().nullable(),
      pincode: z.string().nullable(),
    }),
  }),
})
export async function gallaAddress(id: string, donorId: string, actor: string) {
  return authorized(async ({ read }) => {
    const { galla } = await read('gallas/' + z.uuid().parse(id), locationSchema)
    if (galla.donorId !== donorId || galla.status !== 'ACTIVE')
      return 'Assignment changed. Refresh the directory.'
    const a = galla.address
    return [a.line, a.landmark, a.area, a.city, a.pincode].filter(Boolean).join(', ')
  }, actor)
}

const editable = registration.omit({ mobile: true })
export async function updateDonor(id: string, input: unknown, actor: string) {
  const path = 'donors/' + z.uuid().parse(id)
  const changes = editable.parse(input)
  return authorized(({ patch }) => patch(path, donorSchema, changes), actor)
}
export async function deactivateDonor(id: string, actor: string) {
  const path = 'donors/' + z.uuid().parse(id) + '/deactivate'
  return authorized(
    ({ post }) => post(path, donorSchema, {}),
    actor,
    'Transfer or retire all active Gallas before deactivating this donor.',
  )
}
export async function reactivateDonor(id: string, actor: string) {
  const path = 'donors/' + z.uuid().parse(id) + '/reactivate'
  return authorized(({ post }) => post(path, donorSchema, {}), actor, 'Could not activate this donor.')
}
export async function gallaTypes(actor: string) {
  return authorized(
    async ({ read }) =>
      (
        await read(
          'galla-categories',
          z.object({ items: z.array(z.object({ code: z.string(), active: z.boolean() })) }),
        )
      ).items
        .filter((c) => c.active)
        .map((c) => c.code),
    actor,
  )
}
export async function attachGalla(id: string, name: string, input: unknown, actor: string) {
  const { number, placeType, line, area, areaType } = boxInput.parse(input)
  return authorized(
    async ({ post }) => {
      const g = await post(
        'gallas',
        z.object({
          id: z.string(),
          number: z.number(),
          placeType: z.string(),
          address: z.object({ area: z.string() }),
          collectorName: z.string().nullable(),
        }),
        {
          donorId: z.uuid().parse(id),
          holderName: z.string().trim().min(1).max(120).parse(name),
          number,
          placeType,
          address: { line, area, areaType },
        },
      )
      return {
        id: g.id,
        displayCode: g.number + '/' + g.placeType,
        area: g.address.area,
        collectorName: g.collectorName,
      }
    },
    actor,
    'Number and type already assigned, or donor is inactive.',
  )
}
