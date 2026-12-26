'use server'
import { z } from 'zod'
import { guarded } from '@/services/guard'
import { readFunds } from '@/services/funds'

const fund = z.object({ code: z.string(), amount: z.number() })
const state = z.object({ status: z.string(), totalAmount: z.number(), funds: z.array(fund) })
const detail = z.object({
  collection: z.object({
    id: z.string(),
    displayCode: z.string(),
    donorName: z.string(),
    donorMobile: z.string(),
    month: z.string(),
    status: z.enum(['COLLECTED', 'EMPTY', 'CLOSED']),
    totalAmount: z.number(),
    receiptNo: z.string().nullable(),
    collectedAt: z.string(),
    collectorName: z.string().nullable(),
    funds: z.array(fund),
    cash: z
      .object({
        status: z.enum(['IN_HAND', 'WAITING', 'RECEIVED']),
        receivedByName: z.string().nullable(),
        receivedAt: z.string().nullable(),
      })
      .nullable(),
    canCorrect: z.boolean(),
  }),
  revisions: z.array(
    z.object({
      revision: z.number(),
      before: state,
      after: state,
      reason: z.string(),
      changedByName: z.string(),
      changedAt: z.string(),
    }),
  ),
})
export type EntryDetail = z.infer<typeof detail>

export async function loadEntry(id: string) {
  const path = 'collections/' + z.uuid().parse(id)
  return guarded('/collections', 'Could not load this entry.', async ({ read }) => {
    const [entry, funds] = await Promise.all([read(path, detail), readFunds(read)])
    return { ...entry, funds }
  })
}

const correction = z.object({
  id: z.uuid(),
  status: z.enum(['COLLECTED', 'EMPTY']),
  funds: z.array(z.object({ code: z.string(), amount: z.number().int().positive() })),
  reason: z.string().trim().min(1).max(500),
})
export async function correctEntry(input: z.input<typeof correction>) {
  const { id, ...body } = correction.parse(input)
  return guarded('/collections', 'Could not save the correction.', ({ put }) =>
    put('collections/' + id, z.object({ id: z.string() }), body),
  )
}
