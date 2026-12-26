'use server'
import { z } from 'zod'
import { guarded } from '@/services/guard'

const announcement = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  createdByName: z.string(),
  recipientsCount: z.number(),
  readCount: z.number(),
  createdAt: z.string(),
})
export async function loadAnnouncements() {
  return guarded('/announcements', 'Could not load the announcements.', async ({ user, read }) => ({
    user,
    items: (await read('announcements', z.object({ items: z.array(announcement) }))).items,
  }))
}

const input = z.object({
  title: z.string().trim().min(2).max(140),
  body: z.string().trim().min(4).max(1000),
})
export async function sendAnnouncement(value: z.input<typeof input>) {
  const body = input.parse(value)
  return guarded('/announcements', 'Could not send the announcement.', ({ post }) =>
    post('announcements', announcement, body),
  )
}
