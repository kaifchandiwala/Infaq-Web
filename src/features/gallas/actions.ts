'use server'
import { z } from 'zod'
import { guarded } from '@/services/guard'
import { can } from '@/lib/routes'

const states = ['ACTIVE', 'RETURNED', 'LOST', 'REPLACED'] as const
const address = z.object({
  line: z.string(),
  landmark: z.string().nullable(),
  area: z.string(),
  areaType: z.enum(['INSIDE_MOHALLA', 'OUTSIDE_MOHALLA']),
  city: z.string().nullable(),
  pincode: z.string().nullable(),
})
const galla = z.object({
  id: z.string(),
  number: z.number(),
  displayCode: z.string(),
  donorId: z.string(),
  donorName: z.string(),
  donorMobile: z.string(),
  holderName: z.string(),
  placeType: z.string(),
  address,
  collectorId: z.string().nullable(),
  collectorName: z.string().nullable(),
  status: z.enum(states),
  issuedOn: z.string(),
  retiredOn: z.string().nullable(),
  replacedBy: z.object({ id: z.string(), displayCode: z.string() }).nullable(),
})
export type Galla = z.infer<typeof galla>
const types = z.object({
  items: z.array(
    z.object({
      code: z.string(),
      labels: z.record(z.string(), z.string().optional()),
      active: z.boolean(),
    }),
  ),
})
export type GallaType = z.infer<typeof types>['items'][number]
export type Person = { id: string; name: string }

const filters = z.object({
  q: z.string().trim().max(100),
  area: z.string().max(80),
  collector: z.string(),
  status: z.enum(states).or(z.literal('')),
  cursor: z.string().max(512).optional(),
})
export type GallaFilters = z.infer<typeof filters>

export async function loadGallas(input: GallaFilters) {
  const { q, area, collector, status, cursor } = filters.parse(input)
  return guarded('/gallas', 'Could not load the Gallas.', async ({ user, read }) => {
    const all = can(user, 'VIEW_ALL')
    const [page, areas, categories, staff] = await Promise.all([
      read(
        'gallas',
        z.object({
          items: z.array(galla),
          nextCursor: z.string().nullable(),
          summary: z.object({ total: z.number(), unassigned: z.number() }),
        }),
        {
          limit: 25,
          q: q || undefined,
          area: area || undefined,
          status: status || undefined,
          collectorId: collector && collector !== 'none' ? collector : undefined,
          unassigned: collector === 'none' ? true : undefined,
          cursor,
        },
      ),
      read('areas', z.object({ items: z.array(z.string()) })),
      read('galla-categories', types),
      all
        ? read(
            'users',
            z.object({
              items: z.array(
                z.object({
                  id: z.string(),
                  name: z.string(),
                  isCollector: z.boolean(),
                  status: z.string(),
                }),
              ),
            }),
          )
        : null,
    ])
    return {
      user,
      ...page,
      areas: areas.items,
      types: categories.items,
      collectors: (staff?.items ?? [])
        .filter((p) => p.isCollector && p.status === 'ACTIVE')
        .map(({ id, name }): Person => ({ id, name })),
    }
  })
}

const detail = z.object({
  galla: galla.extend({ canRecord: z.boolean() }),
  owners: z.array(
    z.object({ donorName: z.string(), fromDate: z.string(), toDate: z.string().nullable() }),
  ),
  collections: z.array(
    z.object({
      id: z.string(),
      month: z.string(),
      status: z.enum(['COLLECTED', 'EMPTY', 'CLOSED']),
      totalAmount: z.number(),
      collectorName: z.string().nullable(),
    }),
  ),
  stats: z.object({ lifetimeTotal: z.number(), yearTotal: z.number() }),
})
export type GallaDetail = z.infer<typeof detail>
const path = (id: string) => 'gallas/' + z.uuid().parse(id)

export async function gallaDetail(id: string) {
  return guarded('/gallas', 'Could not load this Galla.', ({ read }) => read(path(id), detail))
}

const rangeInput = z.object({
  fromNumber: z.number().int().positive(),
  toNumber: z.number().int().positive(),
})
/** How many active gallas a number range covers, before assigning it. */
export async function countRange(input: z.input<typeof rangeInput>) {
  const range = rangeInput.parse(input)
  return guarded('/gallas', 'Could not count these Gallas.', async ({ read }) => {
    const found = await read(
      'gallas',
      z.object({ summary: z.object({ total: z.number(), unassigned: z.number() }) }),
      { ...range, status: 'ACTIVE', limit: 1 },
    )
    return found.summary
  })
}

const assignInput = z.union([
  z.object({ collectorId: z.uuid().nullable(), gallaIds: z.array(z.uuid()).min(1).max(1000) }),
  rangeInput.extend({ collectorId: z.uuid().nullable() }),
])
export async function assignGallas(input: z.input<typeof assignInput>) {
  const body = assignInput.parse(input)
  return guarded('/gallas', 'Could not assign these Gallas.', ({ post }) =>
    post('gallas/assign', z.object({ updatedCount: z.number() }), body),
  )
}

const optional = z
  .string()
  .trim()
  .transform((v) => v || null)
const editInput = z.object({
  holderName: z.string().trim().min(1).max(120).optional(),
  placeType: z.string().optional(),
  address: z
    .object({
      line: z.string().trim().min(1).max(200),
      landmark: optional,
      area: z.string().trim().min(1).max(80),
      areaType: z.enum(['INSIDE_MOHALLA', 'OUTSIDE_MOHALLA']),
      city: optional,
      pincode: optional,
    })
    .optional(),
  collectorId: z.uuid().nullable().optional(),
})
export async function updateGalla(id: string, input: z.input<typeof editInput>) {
  const body = editInput.parse(input)
  return guarded('/gallas', 'Could not save this Galla.', ({ patch }) =>
    patch(path(id), z.object({ id: z.string() }), body),
  )
}

export async function findDonors(q: string) {
  const search = z.string().trim().min(1).max(100).parse(q)
  return guarded('/gallas', 'Could not search the donors.', async ({ read }) => {
    const found = await read(
      'donors',
      z.object({
        items: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            mobile: z.string(),
            number: z.number().nullable(),
          }),
        ),
      }),
      { q: search, status: 'ACTIVE', limit: 8 },
    )
    return found.items
  })
}

export async function transferGalla(id: string, donorId: string) {
  const body = { donorId: z.uuid().parse(donorId) }
  return guarded('/gallas', 'Could not transfer this Galla.', ({ post }) =>
    post(
      path(id) + '/transfer',
      z.object({ galla: z.object({ displayCode: z.string(), donorName: z.string() }) }),
      body,
    ),
  )
}

export async function retireGalla(id: string, status: 'RETURNED' | 'LOST' | 'REPLACED') {
  const body = { status: z.enum(['RETURNED', 'LOST', 'REPLACED']).parse(status) }
  return guarded('/gallas', 'Could not close this Galla.', ({ post }) =>
    post(
      path(id) + '/retire',
      z.object({ replacedBy: z.object({ displayCode: z.string() }).nullable() }),
      body,
    ),
  )
}
