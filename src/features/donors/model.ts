import { z } from 'zod'
import type { Staff } from '@/features/dashboard/model'
import { zone } from '@/lib/format'

export const languages = { hi: 'Hindi', gu: 'Gujarati', ur: 'Urdu', en: 'English' }
const language = z.enum(['hi', 'gu', 'ur', 'en'])
const mobile = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a 10-digit number starting with 6, 7, 8 or 9.')
const state = z.enum(['ACTIVE', 'INACTIVE'])
export const registration = z.object({
  name: z.string().trim().min(1, 'Enter a full name.').max(100, 'Use 100 characters or fewer.'),
  mobile,
  altMobile: mobile.nullable(),
  preferredLanguage: language,
})
export const donorSchema = z.object({
  id: z.string(),
  name: z.string(),
  mobile: z.string(),
  altMobile: z.string().nullable(),
  preferredLanguage: language,
  status: state,
  createdAt: z.string(),
  activeGallas: z.number().int().nonnegative(),
  mustChangePin: z.boolean(),
  locked: z.boolean(),
})
export const filtersSchema = z.object({
  q: z.string().trim().max(100),
  status: state.optional(),
  limit: z.number().int().min(1).max(50),
  cursor: z.string().min(1).optional(),
})
export const pageSchema = z.object({ items: z.array(donorSchema), nextCursor: z.string().nullable() })
export const createdSchema = z.object({ donor: donorSchema, temporaryPin: z.string().regex(/^\d{4}$/) })
export type Donor = z.infer<typeof donorSchema>
export type Registration = z.infer<typeof registration>
export type Filters = z.infer<typeof filtersSchema>
export type Directory = z.infer<typeof pageSchema> & { user: Staff }
export type Summary = {
  lifetimeTotal: number
  gallas: { id: string; displayCode: string; area: string; collectorName: string | null }[]
}
export type Sample = { donors: Donor[]; summaries: Record<string, Summary>; user: Staff }
export type Result<T> =
  { ok: true; data: T } | { ok: false; message: string; denied?: boolean; duplicate?: boolean }
const formatter = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: zone,
})
export function joined(date: string) {
  return formatter.format(new Date(date))
}
export function formatMobile(phone: string) {
  return '+91 ' + phone.slice(0, 5) + ' ' + phone.slice(5)
}
