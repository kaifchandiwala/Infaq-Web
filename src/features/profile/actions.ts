'use server'
import { z } from 'zod'
import { guarded } from '@/services/guard'

const me = z.object({
  id: z.string(),
  name: z.string(),
  mobile: z.string(),
  roles: z.object({ admin: z.boolean(), head: z.boolean(), collector: z.boolean() }),
  permissions: z.array(z.string()),
  status: z.literal('ACTIVE'),
})
export type Me = z.infer<typeof me>

export async function loadProfile() {
  return guarded('/profile', 'Could not load your profile.', (auth) => auth.read('me', me))
}

const passwordInput = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z
    .string()
    .min(10)
    .max(128)
    .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v)),
})
export async function changePassword(input: z.input<typeof passwordInput>) {
  const body = passwordInput.parse(input)
  return guarded('/profile', 'Could not change your password.', async (auth) => {
    await auth.post('auth/password', z.unknown(), body)
    return true
  })
}
