import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

/** Sends a visitor without a session to sign-in, and back here afterwards. */
export async function requireSession(path: string) {
  if (!(await cookies()).has('infaq-refresh')) redirect('/login?next=' + path)
}
