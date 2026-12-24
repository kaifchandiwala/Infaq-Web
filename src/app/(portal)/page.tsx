import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { currentMonth } from '@/lib/format'
import { DashboardApp } from '@/features/dashboard/dashboard-app'
import { previewEnabled } from '@/features/auth/preview'

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const signedIn = (await cookies()).has('infaq-refresh')
  const preview = !signedIn && previewEnabled() && (await searchParams).preview === '1'
  if (!signedIn && !preview) redirect('/login')
  return <DashboardApp initialMonth={currentMonth()} preview={preview} />
}
