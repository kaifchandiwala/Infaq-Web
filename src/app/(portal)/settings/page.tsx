import { requireSession } from '@/services/page'
import { SettingsApp } from '@/features/settings/settings-app'

export const metadata = { title: 'Settings | Ikhlas E Khidmat Charitable' }

export default async function Page() {
  await requireSession('/settings')
  return <SettingsApp />
}
