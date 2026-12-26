import { currentMonth } from '@/lib/format'
import { requireSession } from '@/services/page'
import { CashApp } from '@/features/cash/cash-app'

export const metadata = { title: 'Cash Handovers | Ikhlas E Khidmat Charitable' }

export default async function Page() {
  await requireSession('/cash')
  return <CashApp initialMonth={currentMonth()} />
}
