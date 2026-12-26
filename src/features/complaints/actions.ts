'use server'
import { z } from 'zod'
import { guarded } from '@/services/guard'

const states = ['OPEN', 'IN_REVIEW', 'RESOLVED', 'REJECTED'] as const
const complaint = z.object({
  id: z.string(),
  collectionId: z.string(),
  donorName: z.string(),
  donorMobile: z.string(),
  displayCode: z.string(),
  collectionStatus: z.enum(['COLLECTED', 'EMPTY', 'CLOSED']),
  recordedAmount: z.number(),
  receiptNo: z.string().nullable(),
  resolvedByName: z.string().nullable(),
  month: z.string(),
  reason: z.string(),
  claimedAmount: z.number().nullable(),
  message: z.string(),
  status: z.enum(states),
  headResponse: z.string().nullable(),
  createdAt: z.string(),
  resolvedAt: z.string().nullable(),
})
export type Complaint = z.infer<typeof complaint>

export async function loadComplaints(status: string, cursor?: string) {
  const params = {
    limit: 15,
    status: z
      .enum(states)
      .optional()
      .parse(status || undefined),
    cursor: z.string().max(512).optional().parse(cursor),
  }
  return guarded('/complaints', 'Could not load the complaints.', async ({ user, read }) => ({
    user,
    ...(await read(
      'issues',
      z.object({ items: z.array(complaint), nextCursor: z.string().nullable() }),
      params,
    )),
  }))
}

const saved = z.object({ id: z.string(), status: z.enum(states) })
export async function reviewComplaint(id: string) {
  const path = 'issues/' + z.uuid().parse(id) + '/review'
  return guarded('/complaints', 'Could not update this complaint.', ({ post }) => post(path, saved, {}))
}

export async function answerComplaint(id: string, status: 'RESOLVED' | 'REJECTED', reply: string) {
  const path = 'issues/' + z.uuid().parse(id) + '/resolve'
  const body = {
    status: z.enum(['RESOLVED', 'REJECTED']).parse(status),
    headResponse: z.string().trim().min(1).max(500).parse(reply),
  }
  return guarded('/complaints', 'Could not send the answer.', ({ post }) => post(path, saved, body))
}
