import { requireSession } from '@/services/page'
import { AnnouncementsApp } from '@/features/announcements/announcements-app'

export const metadata = { title: 'Announcements | Ikhlas E Khidmat Charitable' }

export default async function Page() {
  await requireSession('/announcements')
  return <AnnouncementsApp />
}
