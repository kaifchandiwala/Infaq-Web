import axios from 'axios'
import { redirect } from 'next/navigation'
import { clearSession, session, status } from './staff'

export type Auth = NonNullable<Awaited<ReturnType<typeof session>>>
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; message: string; code?: string; forbidden?: boolean; user?: Auth['user'] }

/** The backend's `{ error: { code, message } }`, or the fallback. */
export function apiError(error: unknown, fallback: string) {
  const body = axios.isAxiosError(error)
    ? (error.response?.data as { error?: { code?: string; message?: string } } | undefined)?.error
    : undefined
  return { code: body?.code, message: body?.message ?? fallback }
}

/**
 * Runs a staff API call for a server action.
 * Expired sessions go back to sign-in (returning to `next`); a 403 means the
 * backend's access rules refused it, which the page shows as "no access".
 */
export async function guarded<T>(
  next: string,
  fallback: string,
  run: (auth: Auth) => Promise<T>,
): Promise<Result<T>> {
  let auth: Awaited<ReturnType<typeof session>> = null
  try {
    auth = await session()
    if (auth) return { ok: true, data: await run(auth) }
  } catch (error) {
    const http = status(error)
    if (http !== 401) {
      const { code, message } = apiError(error, fallback)
      if (http === 403 && (!code || code === 'FORBIDDEN'))
        return {
          ok: false,
          forbidden: true,
          code,
          message: 'You do not have access to this.',
          user: auth?.user,
        }
      if (http === 400 && message === 'Invalid request input.')
        return { ok: false, code, message: 'Check the information provided and try again.' }
      return { ok: false, code, message }
    }
  }
  await clearSession()
  redirect('/login?reason=expired&next=' + next)
}

export const monthParam = /^\d{4}-(0[1-9]|1[0-2])$/
