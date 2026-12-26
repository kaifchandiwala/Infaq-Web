'use client'
import { useT } from '@/i18n/provider'
import { BrandLogo } from './brand-logo'

export function DashboardLoader({
  signingOut = false,
  label = 'Loading dashboard…',
}: {
  signingOut?: boolean
  label?: string
}) {
  const t = useT()
  return (
    <div className="dashboard-loader" role="status" aria-live="polite">
      <div className="loader-emblem" aria-hidden="true">
        <BrandLogo />
        <span className="loader-ring" />
      </div>
      <strong>Ikhlas E Khidmat Charitable</strong>
      <span>{t(signingOut ? 'Signing out…' : label)}</span>
    </div>
  )
}
