import { requireSession } from '@/services/page'
import { ComplaintsApp } from '@/features/complaints/complaints-app'

export const metadata = { title: 'Complaints | Ikhlas E Khidmat Charitable' }

export default async function Page() {
  await requireSession('/complaints')
  return <ComplaintsApp />
}
