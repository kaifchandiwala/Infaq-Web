import { z } from 'zod'
import type { Read } from './staff'

const labels = z.record(z.string(), z.string().optional())
export type Fund = { code: string; labels: Record<string, string | undefined>; active: boolean }

const fundTypes = z.object({
  items: z.array(z.object({ code: z.string(), labels, active: z.boolean() })),
})

/** Donation types in the Admin's order. */
export async function readFunds(read: Read): Promise<Fund[]> {
  return (await read('fund-types', fundTypes)).items
}
