'use server'
import { z } from 'zod'
import { guarded, monthParam } from '@/services/guard'
import { readFunds } from '@/services/funds'

const fund = z.object({ code: z.string(), amount: z.number() })
const entry = z.object({
  collectionId: z.string(),
  displayCode: z.string(),
  holderName: z.string(),
  amount: z.number(),
  receiptNo: z.string().nullable(),
  collectedAt: z.string(),
  funds: z.array(fund),
})
const cash = z.object({
  collectorId: z.string(),
  month: z.string(),
  total: z.number(),
  funds: z.array(fund),
  entries: z.array(entry),
  otherMonths: z.array(z.object({ month: z.string(), amount: z.number() })),
  receivers: z.array(z.object({ id: z.string(), name: z.string(), isAdmin: z.boolean() })),
})
export type Cash = z.infer<typeof cash>

const handover = z.object({
  id: z.string(),
  collectorId: z.string(),
  collectorName: z.string(),
  month: z.string(),
  amount: z.number(),
  receivedAmount: z.number().nullable(),
  notes: z.string().nullable(),
  status: z.enum(['PENDING', 'VERIFIED', 'REJECTED', 'CANCELLED']),
  submittedAt: z.string(),
  toUserName: z.string().nullable(),
  verifiedByName: z.string().nullable(),
  verifiedAt: z.string().nullable(),
  verificationNote: z.string().nullable(),
  funds: z.array(fund),
  entries: z.array(
    z.object({
      collectionId: z.string(),
      displayCode: z.string(),
      holderName: z.string(),
      amount: z.number(),
    }),
  ),
})
export type Handover = z.infer<typeof handover>

const balance = z.object({
  collectorId: z.string(),
  collectorName: z.string(),
  collectedTotal: z.number(),
  verifiedHandoverTotal: z.number(),
  pendingHandoverTotal: z.number(),
  inHand: z.number(),
})
export type Balance = z.infer<typeof balance>

const month = z.string().regex(monthParam)

export async function loadCash(input: string) {
  const valid = month.parse(input)
  return guarded('/cash', 'Could not load the cash.', async ({ user, read }) => {
    const [mine, list, funds] = await Promise.all([
      read('cash', cash, { month: valid }),
      read('handovers', z.object({ summaries: z.array(balance), items: z.array(handover) }), {
        month: valid,
      }),
      readFunds(read),
    ])
    return { user, mine, funds, balances: list.summaries, handovers: list.items }
  })
}

/** Admin only: the cash another person holds. */
export async function loadCashOf(input: string, collectorId: string) {
  const params = { month: month.parse(input), collectorId: z.uuid().parse(collectorId) }
  return guarded('/cash', 'Could not load the cash.', ({ read }) => read('cash', cash, params))
}

const giveInput = z.object({
  month,
  collectionIds: z.array(z.uuid()).min(1).max(1000),
  amount: z.number().int().positive(),
  toUserId: z.uuid().optional(),
  notes: z.string().trim().max(300).optional(),
  collectorId: z.uuid().optional(),
})
export async function giveCash(input: z.input<typeof giveInput>) {
  const { notes, ...body } = giveInput.parse(input)
  return guarded('/cash', 'Could not save the handover.', ({ post }) =>
    post('handovers', handover, { ...body, ...(notes && { notes }) }),
  )
}

const answerInput = z.object({
  id: z.uuid(),
  status: z.enum(['VERIFIED', 'REJECTED']),
  receivedAmount: z.number().int().min(0).optional(),
  verificationNote: z.string().trim().max(300).optional(),
})
export async function answerHandover(input: z.input<typeof answerInput>) {
  const { id, verificationNote, ...body } = answerInput.parse(input)
  return guarded('/cash', 'Could not save your answer.', ({ post }) =>
    post('handovers/' + id + '/verify', handover, {
      ...body,
      ...(verificationNote && { verificationNote }),
    }),
  )
}

export async function cancelHandover(id: string) {
  const path = 'handovers/' + z.uuid().parse(id) + '/cancel'
  return guarded('/cash', 'Could not take the handover back.', ({ post }) => post(path, handover, {}))
}
