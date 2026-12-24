'use server'
import axios from 'axios'
import { returnPaths } from '@/lib/routes'
import { redirect, RedirectType } from 'next/navigation'
import { z } from 'zod'
import { authenticate, revoke, status } from '@/services/staff'
import { zone } from '@/lib/format'

const credentials = z.object({
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/),
  password: z.string().min(1).max(128),
})
export async function signIn(_previous: string, form: FormData): Promise<string> {
  const input = credentials.safeParse({ mobile: form.get('mobile'), password: form.get('password') })
  if (!input.success) return 'Enter a valid 10-digit mobile number and password.'
  try {
    await authenticate(input.data.mobile, input.data.password)
  } catch (error) {
    const details = axios.isAxiosError(error) ? error.response?.data?.error?.details : undefined
    switch (status(error)) {
      case 401:
        return 'Check your mobile number and password and try again.'
      case 403:
        return 'Staff access is unavailable for this account. Contact your administrator.'
      case 423: {
        const until = Date.parse(details?.lockedUntil)
        if (!Number.isFinite(until)) return 'Account temporarily locked. Please try again later.'
        const time = new Intl.DateTimeFormat('en-IN', {
          timeZone: zone,
          day: 'numeric',
          month: 'short',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
        }).format(until)
        return 'Account temporarily locked. Try again after ' + time + ' IST.'
      }
      case 429:
        return 'Too many attempts. Please wait before trying again.'
      default:
        return 'Staff sign-in is unavailable. Please try again shortly.'
    }
  }
  const next = form.get('next')
  redirect(
    typeof next === 'string' && returnPaths.includes(next) ? next : '/',
    RedirectType.replace,
  )
}
export async function signOut() {
  let reason = 'signed-out'
  try {
    await revoke()
  } catch {
    reason = 'local-only'
  }
  return reason
}
