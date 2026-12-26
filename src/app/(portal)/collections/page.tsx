import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { currentMonth } from '@/lib/format'
import { previewEnabled } from '@/features/auth/preview'
import { sampleDirectory } from '@/features/donors/preview'
import { Register } from './register'

export const metadata = { title: 'Collections | Ikhlas E Khidmat Charitable' }

const sampleFunds = [
  { code: 'SADQA', labels: { en: 'Sadka', hi: 'सदक़ा' }, active: true },
  { code: 'ZAKAT', labels: { en: 'Zakat', hi: 'ज़कात' }, active: true },
  { code: 'LILLAH', labels: { en: 'Lillah', hi: 'लिल्लाह' }, active: true },
]

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string; view?: string }>
}) {
  const params = await searchParams
  const initialTab = params.view === 'pending' ? 'pending' : 'register'
  if ((await cookies()).has('infaq-refresh')) {
    return <Register initialMonth={currentMonth()} initialTab={initialTab} />
  }
  if (!previewEnabled() || params.preview !== '1') redirect('/login?next=/collections')

  const { donors, summaries, user } = sampleDirectory()
  const allBoxes = donors.flatMap((d) =>
    summaries[d.id].gallas.map((g) => ({
      id: g.id,
      displayCode: g.displayCode,
      donorName: d.name,
      donorMobile: d.mobile,
      holderName: d.name,
      collectorName: g.collectorName,
      area: g.area,
    })),
  )

  const items = allBoxes.slice(0, 12).map((g, i) => {
    const status =
      i % 7 === 4 ? ('EMPTY' as const) : i % 7 === 5 ? ('CLOSED' as const) : ('COLLECTED' as const)
    const totalAmount = status === 'COLLECTED' ? 500 + i * 25 : 0
    return {
      ...g,
      status,
      totalAmount,
      month: '2026-12',
      receiptNo: totalAmount ? 'RCP-202612-' + g.displayCode : null,
      collectedAt: '2026-12-20T10:00:00+05:30',
      funds: totalAmount ? [{ code: 'SADQA', amount: totalAmount }] : [],
      hasOpenIssue: i === 3,
      cashStatus: totalAmount
        ? i < 4
          ? ('IN_HAND' as const)
          : i < 8
            ? ('WAITING' as const)
            : ('RECEIVED' as const)
        : null,
    }
  })

  const pendingBoxes = allBoxes.slice(12).map((g) => ({
    ...g,
    monthStatus: 'PENDING' as const,
    canRecord: true,
  }))

  return (
    <Register
      initialMonth="2026-12"
      initialTab={initialTab}
      sample={{
        user: { ...user, status: 'ACTIVE' },
        funds: sampleFunds,
        items,
        boxes: allBoxes,
        pending: pendingBoxes,
      }}
    />
  )
}
