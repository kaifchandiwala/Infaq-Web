import { usePathname } from 'next/navigation'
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
import { period, initials } from '@/lib/format'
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
  const collections = usePathname() === '/collections'
  return (
    <header className={controls ? 'top' : 'top directory-header'}>
      <button className="icon-btn mobile-toggle" aria-label="Open navigation" onClick={menu}>
        <Menu />
      </button>
      <div className="heading">
        <div className="flex items-center gap-2">
          <h1>{controls ? 'Dashboard' : collections ? 'Collections' : 'Donors'}</h1>
          {preview && <span className="sample">Sample data</span>}
        </div>
        <p>
          {!controls
            ? collections
              ? 'Record the Sadka counted from each box'
              : 'Register donors and manage their Gallas'
            : supervisor(user)
              ? 'Monthly Galla collections and cash handovers'
              : 'Your assigned visits and cash handovers'}
        </p>
      </div>
      <div className="utilities">
        {controls && (
          <>
            <button className="month" onClick={controls.choose}>
              {controls.updating ? <LoaderCircle className="animate-spin" /> : <CalendarDays />}
              <span>{period(controls.month)}</span>
              <ChevronDown />
            </button>
            <button
              className="icon-btn"
              aria-label="Refresh dashboard"
              title="Refresh dashboard"
              disabled={controls.refreshing}
              onClick={controls.refresh}
            >
              <RefreshCw className={controls.refreshing ? 'animate-spin' : undefined} />
            </button>
            {supervisor(user) && (
              <button className="icon-btn" aria-label="Search dashboard" onClick={controls.search}>
                <Search />
              </button>
            )}
          </>
        )}
        <button className="icon-btn" aria-label={dark ? 'Light mode' : 'Dark mode'} onClick={toggle}>
          {dark ? <Sun /> : <Moon />}
        </button>
        {controls && (
          <button
            className="icon-btn relative"
            aria-label="Operational alerts"
            onClick={controls.alerts}
          >
            <Bell />
            {controls.hasAlerts && <i />}
          </button>
        )}
        <button className="profile" aria-label="Account menu" onClick={profile}>
          <b>{initials(user.name)}</b>
          <span>
            <strong>{user.name}</strong>
            {roleName(user)}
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
