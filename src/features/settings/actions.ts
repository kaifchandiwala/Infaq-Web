'use server'
import { z } from 'zod'
import { guarded } from '@/services/guard'

const labels = z.record(z.string(), z.string().optional())
const item = z.object({
  code: z.string(),
  labels,
  active: z.boolean(),
  sortOrder: z.number(),
  gallaCount: z.number().optional(),
})
export type ListItem = z.infer<typeof item>
export type ListKind = 'fund-types' | 'galla-categories'
const list = z.object({ items: z.array(item) })
const helpline = z.object({ name: z.string(), phone: z.string() })

export async function loadSettings() {
  return guarded('/settings', 'Could not load the settings.', async ({ user, read }) => {
    const [settings, funds, types] = await Promise.all([
      read('settings', z.object({ helplines: z.array(helpline) })),
      read('fund-types', list),
      read('galla-categories', list),
    ])
    return { user, helplines: settings.helplines, funds: funds.items, types: types.items }
  })
}

const helplinesInput = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(80),
      phone: z
        .string()
        .trim()
        .regex(/^[6-9]\d{9}$/),
    }),
  )
  .max(10)
export async function saveHelplines(input: z.input<typeof helplinesInput>) {
  const helplines = helplinesInput.parse(input)
  return guarded('/settings', 'Could not save the helplines.', ({ patch }) =>
    patch('settings', z.object({ helplines: z.array(helpline) }), { helplines }),
  )
}

const kinds = z.enum(['fund-types', 'galla-categories'])
const names = z.object({
  en: z.string().trim().min(1).max(60),
  hi: z.string().trim().min(1).max(60),
  ur: z.string().trim().min(1).max(60).optional(),
  gu: z.string().trim().min(1).max(60).optional(),
})
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_]{2,20}$/)

export async function addItem(kind: ListKind, input: { code: string; labels: z.input<typeof names> }) {
  const path = kinds.parse(kind)
  const body = z.object({ code, labels: names }).parse(input)
  return guarded('/settings', 'Could not add this.', ({ post }) => post(path, item, body))
}

export async function updateItem(
  kind: ListKind,
  id: string,
  input: { labels?: z.input<typeof names>; active?: boolean },
) {
  const path = kinds.parse(kind) + '/' + code.parse(id)
  const body = z.object({ labels: names.optional(), active: z.boolean().optional() }).parse(input)
  return guarded('/settings', 'Could not save this.', ({ patch }) => patch(path, item, body))
}

const activity = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      actorName: z.string().nullable(),
      action: z.string(),
      summary: z.string(),
      createdAt: z.string(),
    }),
  ),
  nextCursor: z.string().nullable(),
})
export async function loadActivity(cursor?: string) {
  const params = { limit: 20, cursor: z.string().max(512).optional().parse(cursor) }
  return guarded('/settings', 'Could not load the activity.', ({ read }) =>
    read('audit-logs', activity, params),
  )
}
