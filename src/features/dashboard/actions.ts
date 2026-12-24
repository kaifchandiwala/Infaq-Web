'use server'
import { z } from 'zod'
import { session, clearSession, status } from '@/services/staff'
import { redirect, RedirectType } from 'next/navigation'
import { previewEnabled } from '@/features/auth/preview'
import { currentMonth, shift } from '@/lib/format'
import { loadOverview, loadPersonal, loadTrend } from './queries'
import { supervisor, type View } from './model'

const monthKey = z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/)
async function endSession(reason: 'expired' | 'forbidden'): Promise<never> {
  await clearSession()
  redirect('/login?reason=' + reason, RedirectType.replace)
}

export async function trendReport(input: unknown) {
  const valid = z
    .object({ from: monthKey, to: monthKey, preview: z.boolean(), userId: z.string() })
    .safeParse(input)
  if (!valid.success) return null
  const { from, to, preview, userId } = valid.data
  if (from > to || from < shift(to, -11) || to > currentMonth()) return null
  if (preview && previewEnabled()) return (await import('./preview')).sampleTrend(from, to)
  try {
    const auth = await session()
    if (!auth) return endSession('expired')
    if (auth.user.id !== userId || !supervisor(auth.user)) return endSession('forbidden')
    return await loadTrend(auth.read, from, to)
  } catch (e) {
    if (status(e) === 401) return endSession('expired')
    if (status(e) === 403) return endSession('forbidden')
    return null
  }
}

export async function dashboard(input: unknown): Promise<View> {
  const valid = z.object({ month: monthKey, preview: z.boolean() }).safeParse(input)
  const invalid = { kind: 'error', message: 'Choose a valid month.' } as const
  if (!valid.success) return invalid
  const { month, preview } = valid.data
  if (preview && previewEnabled()) return (await import('./preview')).sample(month)
  if (month > currentMonth()) return invalid
  try {
    const auth = await session()
    if (!auth) return endSession('expired')
    const { user, read } = auth
    if (supervisor(user)) return { kind: 'overview', user, data: await loadOverview(read, month) }
    if (user.roles.collector)
      return { kind: 'personal', user, data: await loadPersonal(read, user, month) }
    return endSession('forbidden')
  } catch (e) {
    if (status(e) === 401) return endSession('expired')
    if (status(e) === 403) return endSession('forbidden')
    return {
      kind: 'error',
      message:
        status(e) === 429
          ? 'Request limit reached. Please retry shortly.'
          : 'Unable to load the dashboard. Check the staff API connection and try again.',
    }
  }
}
