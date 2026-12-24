'use server'
import { z } from 'zod'
import { guarded } from '@/services/guard'

const member = z.object({
  id: z.string(),
  name: z.string(),
  mobile: z.string(),
  isAdmin: z.boolean(),
  isHead: z.boolean(),
  isCollector: z.boolean(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  createdAt: z.string(),
  assignedGallas: z.number(),
  lastLoginAt: z.string().nullable(),
  locked: z.boolean(),
})
export type Member = z.infer<typeof member>

/** Team management is Admin only. A Head can read the list via the API but this page is not theirs. */
export async function loadTeam() {
  return guarded('/team', 'Could not load the team.', async (auth) => ({
    user: auth.user,
    members: auth.user.roles.admin
      ? (await auth.read('users', z.object({ items: z.array(member) }))).items
      : null,
  }))
}

const password = z
  .string()
  .min(10)
  .max(128)
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v))
const roles = { isAdmin: z.boolean(), isHead: z.boolean(), isCollector: z.boolean() }

const createInput = z.object({
  name: z.string().trim().min(2).max(100),
  mobile: z.string().regex(/^[6-9]\d{9}$/),
  password,
  ...roles,
})
export async function createMember(input: z.input<typeof createInput>) {
  const body = createInput.parse(input)
  return guarded('/team', 'Could not add this staff member.', (auth) => auth.post('users', member, body))
}

const updateInput = z.object({
  id: z.uuid(),
  name: z.string().trim().min(2).max(100).optional(),
  password: password.optional(),
  isAdmin: z.boolean().optional(),
  isHead: z.boolean().optional(),
  isCollector: z.boolean().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
})
export async function updateMember(input: z.input<typeof updateInput>) {
  const { id, ...body } = updateInput.parse(input)
  return guarded('/team', 'Could not update this staff member.', (auth) =>
    auth.patch('users/' + id, member, body),
  )
}

/** Permanent delete. The backend refuses accounts with any history; those must be deactivated. */
export async function deleteMember(id: string) {
  const valid = z.uuid().parse(id)
  return guarded('/team', 'Could not delete this staff member.', async (auth) => {
    await auth.remove('users/' + valid)
    return true
  })
}
