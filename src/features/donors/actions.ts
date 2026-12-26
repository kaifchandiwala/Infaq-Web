'use server'
import { z } from 'zod'
import { guarded, type Auth } from '@/services/guard'
import { boxInput } from './box-input'
import {
  pageSchema,
  createdSchema,
  donorSchema,
  filtersSchema,
  registration,
  type GallaType,
  type Result,
  type Summary,
} from './model'

/**
 * `actor` is the account shown on screen. When another account signed in since
 * (a second tab), the change is refused instead of being saved in its name.
 */
async function authorized<T>(run: (auth: Auth) => Promise<T>, actor?: string): Promise<Result<T>> {
  const result = await guarded(
    '/donors',
    'The donor service is unavailable. Please try again.',
    async (auth) => (actor !== undefined && auth.user.id !== actor ? null : { value: await run(auth) }),
  )
  if (result.ok && result.data) return { ok: true, data: result.data.value }
  if (result.ok || result.forbidden)
    return {
      ok: false,
      denied: true,
      message: 'You do not have access to this.',
      user: result.ok ? undefined : result.user,
    }
  return {
    ok: false,
    message: result.message,
    duplicate: result.message === 'A donor with this mobile number already exists.',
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
    if (galla.donorId !== donorId || galla.status !== 'ACTIVE') return null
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
  return authorized(({ post }) => post(path, donorSchema, {}), actor)
}
export async function reactivateDonor(id: string, actor: string) {
  const path = 'donors/' + z.uuid().parse(id) + '/reactivate'
  return authorized(({ post }) => post(path, donorSchema, {}), actor)
}
export async function resetDonorPin(id: string, actor: string) {
  const path = 'donors/' + z.uuid().parse(id) + '/reset-pin'
  return authorized(
    async ({ post }) => (await post(path, createdSchema.pick({ temporaryPin: true }), {})).temporaryPin,
    actor,
  )
}

/** What the box form needs: the types in use and the number the next box gets. */
export async function boxOptions(donorId: string | undefined, actor: string) {
  const id = z.uuid().optional().parse(donorId)
  return authorized(async ({ read }) => {
    const [types, next] = await Promise.all([
      read(
        'galla-categories',
        z.object({
          items: z.array(
            z.object({
              code: z.string(),
              active: z.boolean(),
              labels: z.record(z.string(), z.string().optional()),
            }),
          ),
        }),
      ),
      read('gallas/next-code', z.object({ number: z.number() }), { donorId: id }),
    ])
    return {
      types: types.items
        .filter((type) => type.active)
        .map(({ code, labels }): GallaType => ({ code, labels })),
      nextNumber: next.number,
    }
  }, actor)
}
export async function attachGalla(id: string, name: string, input: unknown, actor: string) {
  const { number, placeType, line, area, areaType } = boxInput.parse(input)
  return authorized(async ({ post }) => {
    const g = await post(
      'gallas',
      z.object({
        id: z.string(),
        displayCode: z.string(),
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
      displayCode: g.displayCode,
      area: g.address.area,
      collectorName: g.collectorName,
    }
  }, actor)
}
