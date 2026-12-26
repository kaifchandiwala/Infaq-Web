import axios from 'axios'
import { cookies } from 'next/headers'
import { z } from 'zod'

const tokens = z.object({ accessToken: z.string().min(1), refreshToken: z.string().min(1) })
const staff = z.object({
  id: z.string(),
  name: z.string(),
  status: z.literal('ACTIVE'),
  roles: z.object({ admin: z.boolean(), head: z.boolean(), collector: z.boolean() }),
  permissions: z.array(z.string()),
})
const access = 'infaq-access',
  refresh = 'infaq-refresh'
const options = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}
function api() {
  const base = process.env.INFAQ_API_BASE_URL
  if (!base) throw Error('Missing API configuration')
  return axios.create({ baseURL: base.replace(/\/$/, '') + '/staff/', timeout: 12000, maxRedirects: 0 })
}
export function status(e: unknown) {
  return axios.isAxiosError(e) ? e.response?.status : undefined
}
async function save(data: unknown) {
  const pair = tokens.parse(data),
    jar = await cookies()
  jar.set(access, pair.accessToken, options)
  jar.set(refresh, pair.refreshToken, options)
  return pair.accessToken
}
export async function authenticate(mobile: string, password: string) {
  await save((await api().post('auth/login', { mobile, password })).data)
}
export async function clearSession() {
  const jar = await cookies()
  jar.delete(access)
  jar.delete(refresh)
}
export async function revoke() {
  const token = (await cookies()).get(refresh)?.value
  try {
    if (token) await api().post('auth/logout', { refreshToken: token })
  } finally {
    await clearSession()
  }
}
const rotating = new Map<string, Promise<unknown>>()
async function rotate(token: string) {
  const existing = rotating.get(token)
  if (existing) return existing
  const job = api()
    .post('auth/refresh', { refreshToken: token })
    .then((r) => r.data)
    .finally(() => rotating.delete(token))
  rotating.set(token, job)
  return job
}
export type Read = <T>(
  path: string,
  schema: z.ZodType<T>,
  params?: Record<string, string | number | boolean | undefined>,
) => Promise<T>
export async function session() {
  const jar = await cookies(),
    token = jar.get(refresh)?.value
  if (!token) return null
  const client = api()
  const authorize = (jwt: string) => {
    client.defaults.headers.common.Authorization = 'Bearer ' + jwt
  }
  const read: Read = async (path, schema, params) =>
    schema.parse((await client.get(path, { params })).data)
  const post = async <T>(path: string, schema: z.ZodType<T>, body: unknown) =>
    schema.parse((await client.post(path, body)).data)
  const patch = async <T>(path: string, schema: z.ZodType<T>, body: unknown) =>
    schema.parse((await client.patch(path, body)).data)
  const put = async <T>(path: string, schema: z.ZodType<T>, body: unknown) =>
    schema.parse((await client.put(path, body)).data)
  const remove = async (path: string) => {
    await client.delete(path)
  }
  // Check identity before launching parallel reads so only one request rotates tokens.
  const jwt = jar.get(access)?.value
  authorize(jwt ?? (await save(await rotate(token))))
  try {
    return { user: await read('me', staff), read, post, patch, put, remove }
  } catch (e) {
    if (status(e) !== 401) throw e
    authorize(await save(await rotate(token)))
    return { user: await read('me', staff), read, post, patch, put, remove }
  }
}
