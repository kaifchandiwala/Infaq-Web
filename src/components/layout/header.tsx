import { usePathname } from 'next/navigation'
import { pageFor, pages } from '@/lib/routes'
import {
  RefreshCw,
  LoaderCircle,
  CalendarDays,
  Search,
  Bell,
  ChevronDown,
  Menu,
  Moon,
  Sun,
} from 'lucide-react'
import { initials } from '@/lib/format'
import { useT } from '@/i18n/provider'
import { roleName, supervisor, type Staff } from '@/features/dashboard/model'
export type DashboardControls = {
  month: string
  refreshing: boolean
  refresh: () => void
  updating: boolean
  choose: () => void
  search: () => void
  alerts: () => void
  hasAlerts: boolean
}
export function Header({
  user,
  preview,
  dark,
  toggle,
  menu,
  profile,
  controls,
}: {
  user: Staff
  preview: boolean
  dark: boolean
  toggle: () => void
  menu: () => void
  profile: () => void
  controls?: DashboardControls
}) {
  const page = pageFor(usePathname())
  const t = useT()
  return (
    <header className={controls ? 'top' : 'top directory-header'}>
      <button className="icon-btn mobile-toggle" aria-label={t('Open navigation')} onClick={menu}>
        <Menu />
      </button>
      <div className="heading">
        <div className="flex items-center gap-2">
          <h1>{t(controls ? 'Dashboard' : page)}</h1>
          {preview && <span className="sample">{t('Sample data')}</span>}
        </div>
        <p>
          {t(
            !controls
              ? pages[page].subtitle
              : supervisor(user)
                ? 'Monthly Galla collections and cash'
                : 'Your visits and the collections you recorded',
          )}
        </p>
      </div>
      <div className="utilities">
        {controls && (
          <>
            <button className="month" onClick={controls.choose}>
              {controls.updating ? <LoaderCircle className="animate-spin" /> : <CalendarDays />}
              <span>{t.period(controls.month)}</span>
              <ChevronDown />
            </button>
            <button
              className="icon-btn"
              aria-label={t('Refresh dashboard')}
              title={t('Refresh dashboard')}
              disabled={controls.refreshing}
              onClick={controls.refresh}
            >
              <RefreshCw className={controls.refreshing ? 'animate-spin' : undefined} />
            </button>
            {supervisor(user) && (
              <button className="icon-btn" aria-label={t('Search dashboard')} onClick={controls.search}>
                <Search />
              </button>
            )}
          </>
        )}
        <button className="icon-btn" aria-label={t(dark ? 'Light mode' : 'Dark mode')} onClick={toggle}>
          {dark ? <Sun /> : <Moon />}
        </button>
        {controls && (
          <button
            className="icon-btn relative"
            aria-label={t('Operational alerts')}
            onClick={controls.alerts}
          >
            <Bell />
            {controls.hasAlerts && <i />}
          </button>
        )}
        <button className="profile" aria-label={t('Account menu')} onClick={profile}>
          <b>{initials(user.name)}</b>
          <span>
            <strong>{user.name}</strong>
            {t(roleName(user))}
          </span>
          <ChevronDown />
        </button>
      </div>
    </header>
  )
}
export function Banner() {
  return (
    <div className="banner">
      <div>
        <strong>Ikhlas E Khidmat Charitable</strong>
        <span>In The Service of Humanity</span>
      </div>
    </div>
  )
}
