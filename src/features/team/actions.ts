'use server'
import { z } from 'zod'
import { guarded } from '@/services/guard'
import { can, permissions } from '@/lib/routes'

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
  permissions: z.array(z.string()),
  outstandingCash: z.number(),
})
export type Member = z.infer<typeof member>

/** The Admin manages everyone. A person with MANAGE_COLLECTORS adds collectors and resets their passwords. */
export async function loadTeam() {
  return guarded('/team', 'Could not load the team.', async (auth) => ({
    user: auth.user,
    members: can(auth.user, 'MANAGE_COLLECTORS')
      ? (await auth.read('users', z.object({ items: z.array(member) }))).items
      : null,
  }))
}

const password = z
  .string()
  .min(10)
  .max(128)
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v))
const access = z.array(z.enum(permissions)).optional()
const roles = { isAdmin: z.boolean(), isHead: z.boolean(), isCollector: z.boolean() }

const createInput = z.object({
  name: z.string().trim().min(2).max(100),
  mobile: z.string().regex(/^[6-9]\d{9}$/),
  password,
  ...roles,
  permissions: access,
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
  permissions: access,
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
