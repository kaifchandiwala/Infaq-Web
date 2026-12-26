import { requireSession } from '@/services/page'
import { GallasApp } from '@/features/gallas/gallas-app'

export const metadata = { title: 'Gallas | Ikhlas E Khidmat Charitable' }

export default async function Page() {
  await requireSession('/gallas')
  return <GallasApp />
}
