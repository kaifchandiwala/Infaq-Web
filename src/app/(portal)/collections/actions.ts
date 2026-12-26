'use server'
import axios from 'axios'
import { z } from 'zod'
import { redirect } from 'next/navigation'
import { readFunds } from '@/services/funds'
import { clearSession, session, status } from '@/services/staff'

const result = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      displayCode: z.string(),
      donorName: z.string(),
      donorMobile: z.string().optional(),
      collectorName: z.string().nullable(),
      status: z.enum(['COLLECTED', 'EMPTY', 'CLOSED']),
      receiptNo: z.string().nullable(),
      month: z.string(),
      totalAmount: z.number(),
      collectedAt: z.string(),
      funds: z.array(z.object({ code: z.string(), amount: z.number() })),
      hasOpenIssue: z.boolean(),
      cashStatus: z.enum(['IN_HAND', 'WAITING', 'RECEIVED']).nullable(),
    }),
  ),
  summary: z.object({ count: z.number(), totalAmount: z.number() }),
  nextCursor: z.string().nullable(),
})

const boxLookupResult = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      displayCode: z.string(),
      donorName: z.string(),
      donorMobile: z.string().optional(),
      holderName: z.string(),
      collectorName: z.string().nullable(),
      status: z.string(),
      address: z.object({ area: z.string() }),
    }),
  ),
})

const pendingLookupResult = z.object({
  month: z.string(),
  items: z.array(
    z.object({
      id: z.string(),
      displayCode: z.string(),
      holderName: z.string(),
      donorName: z.string(),
      donorMobile: z.string(),
      area: z.string(),
      collectorName: z.string().nullable(),
      monthStatus: z.enum(['PENDING', 'CLOSED']),
      canRecord: z.boolean(),
    }),
  ),
})

const recordedCollection = z.object({
  id: z.string(),
  gallaId: z.string(),
  month: z.string(),
  status: z.enum(['COLLECTED', 'EMPTY', 'CLOSED']),
  totalAmount: z.number(),
  funds: z.array(z.object({ code: z.string(), amount: z.number() })),
  collectedAt: z.string(),
  receiptNo: z.string().nullable(),
  revision: z.number(),
})

export async function listCollections(
  month: string,
  state: string,
  cash: string,
  q: string,
  cursor?: string,
) {
  const params = {
    limit: 15,
    month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .parse(month),
    status: z
      .enum(['COLLECTED', 'EMPTY', 'CLOSED'])
      .optional()
      .parse(state || undefined),
    cash: z
      .enum(['IN_HAND', 'WAITING', 'RECEIVED'])
      .optional()
      .parse(cash || undefined),
    q: z.string().trim().max(100).parse(q) || undefined,
    cursor: z.string().max(512).optional().parse(cursor),
  }
  try {
    const auth = await session()
    if (auth) {
      const [page, funds] = await Promise.all([
        auth.read('collections', result, params),
        readFunds(auth.read),
      ])
      return { user: auth.user, funds, ...page }
    }
  } catch (error) {
    if (status(error) !== 401) throw new Error('Could not load collections.')
  }
  await clearSession()
  redirect('/login?next=/collections')
}

export async function lookupActiveBoxes(search: string) {
  const q = z.string().trim().max(100).parse(search)
  try {
    const auth = await session()
    if (!auth) redirect('/login?next=/collections')
    return await auth.read('gallas', boxLookupResult, {
      limit: 10,
      status: 'ACTIVE',
      q: q || undefined,
    })
  } catch (error) {
    if (status(error) === 401) {
      await clearSession()
      redirect('/login?next=/collections')
    }
    throw new Error('Could not search the boxes.')
  }
}

export async function listPendingBoxes(month: string) {
  const validMonth = z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .parse(month)
  try {
    const auth = await session()
    if (!auth) redirect('/login?next=/collections')
    return await auth.read('pending-gallas', pendingLookupResult, { month: validMonth })
  } catch (error) {
    if (status(error) === 401) {
      await clearSession()
      redirect('/login?next=/collections')
    }
    throw new Error('Could not load pending boxes.')
  }
}

export async function recordBoxCollection(input: {
  gallaId: string
  month: string
  status: 'COLLECTED' | 'EMPTY' | 'CLOSED'
  funds: { code: string; amount: number }[]
}) {
  const payload = z
    .object({
      gallaId: z.string().uuid(),
      month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
      status: z.enum(['COLLECTED', 'EMPTY', 'CLOSED']),
      funds: z.array(
        z.object({
          code: z.string().trim().min(1).max(20),
          amount: z.number().int().min(1),
        }),
      ),
    })
    .parse(input)

  try {
    const auth = await session()
    if (!auth) return { ok: false as const, message: 'Session expired. Please sign in again.' }
    const saved = await auth.post('collections', recordedCollection, payload)
    return { ok: true as const, collection: saved }
  } catch (error) {
    if (status(error) === 401) {
      await clearSession()
      redirect('/login?next=/collections')
    }
    if (axios.isAxiosError(error)) {
      const msg = (error.response?.data as { error?: { message?: string } } | undefined)?.error?.message
      return { ok: false as const, message: msg ?? 'Could not save this box entry.' }
    }
    return { ok: false as const, message: 'Could not save this box entry.' }
  }
}
