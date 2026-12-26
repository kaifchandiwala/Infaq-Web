import { currentMonth } from '@/lib/format'
import { requireSession } from '@/services/page'
import { ReportsApp } from '@/features/reports/reports-app'

export const metadata = { title: 'Reports | Ikhlas E Khidmat Charitable' }

export default async function Page() {
  await requireSession('/reports')
  return <ReportsApp currentMonth={currentMonth()} />
}
