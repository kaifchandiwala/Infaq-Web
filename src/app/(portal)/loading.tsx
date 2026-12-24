'use client'
import { usePathname } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { DashboardApp } from '@/features/dashboard/dashboard-app'
import { usePortalIdentity } from '@/components/layout/portal'
import { currentMonth } from '@/lib/format'
export default function Loading() {
  const path = usePathname()
  const identity = usePortalIdentity()
  const client = useQueryClient()
  const month =
    client.getQueryData<{ month: string }>(['dashboard-selection', identity?.preview])?.month ??
    (identity?.preview ? '2026-12' : currentMonth())
  if (path === '/' && identity && client.getQueryData(['dashboard', identity.preview, month]))
    return <DashboardApp preview={identity.preview} initialMonth={month} />
  return (
    <DashboardLoader
      label={
        path === '/collections'
          ? 'Loading collections…'
          : path === '/donors'
              ? 'Loading donors…'
              : 'Loading dashboard…'
      }
    />
  )
}
