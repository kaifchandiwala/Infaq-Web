import axios from 'axios'
import { redirect } from 'next/navigation'
import { clearSession, session, status } from './staff'

export type Auth = NonNullable<Awaited<ReturnType<typeof session>>>
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; forbidden?: boolean; fields?: Record<string, string> }

/** The backend's `{ error: { message } }`, or the fallback. */
export function apiMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as
      | { error?: { message?: string; fields?: Record<string, string> } }
      | undefined
    return { message: body?.error?.message ?? fallback, fields: body?.error?.fields }
  }
  return { message: fallback }
}

/**
 * Runs a staff API call for a server action.
 * Expired sessions go back to sign-in (returning to `next`); a 403 means the
 * backend's role rules refused it, which the page shows as "no access".
 */
export async function guarded<T>(
  next: string,
  fallback: string,
  run: (auth: Auth) => Promise<T>,
): Promise<Result<T>> {
  try {
    const auth = await session()
    if (auth) return { ok: true, data: await run(auth) }
  } catch (error) {
    const code = status(error)
    if (code === 403)
      return { ok: false, forbidden: true, message: 'Your role does not have access to this.' }
    if (code !== 401) return { ok: false, ...apiMessage(error, fallback) }
  }
  await clearSession()
  redirect('/login?next=' + next)
}

export const monthParam = /^\d{4}-(0[1-9]|1[0-2])$/
