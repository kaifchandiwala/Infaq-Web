import { BrandLogo } from '@/components/ui/brand-logo'
import {
  House,
  Users,
  ClipboardCheck,
  PanelLeftClose,
  PanelLeftOpen,
  UserRound,
  LogOut,
  ShieldCheck,
  Box,
  ChartColumn,
  HandCoins,
  Megaphone,
  MessageSquareWarning,
  Settings,
  type LucideIcon,
} from 'lucide-react'
import type { Dashboard, Staff } from '@/features/dashboard/model'
import { Hint } from '@/components/ui/dialog'
import { useT } from '@/i18n/provider'
import { canAccess, livePages, pages, type PageName } from '@/lib/routes'
type Entry = [PageName | 'Logout', LucideIcon]
const groups: [string, Entry[]][] = [
  [
    'Overview',
    [
      ['Dashboard', House],
      ['Reports', ChartColumn],
    ],
  ],
  [
    'Management',
    [
      ['Donors', Users],
      ['Gallas', Box],
      ['Collections', ClipboardCheck],
      ['Cash Handovers', HandCoins],
      ['Complaints', MessageSquareWarning],
      ['Announcements', Megaphone],
    ],
  ],
  [
    'Administration',
    [
      ['Team', ShieldCheck],
      ['Settings', Settings],
    ],
  ],
  [
    'Account',
    [
      ['My Profile', UserRound],
      ['Logout', LogOut],
    ],
  ],
]
export function Sidebar({
  user,
  data,
  small,
  drawer,
  toggle,
  logout,
  navigate,
  current,
  preview,
}: {
  user: Staff
  data?: Dashboard
  small: boolean
  drawer: boolean
  toggle: () => void
  logout: () => void
  navigate: (page: PageName) => void
  current: PageName
  preview: boolean
}) {
  const t = useT()
  const badges: Record<string, number | null | undefined> = {
    Collections: data?.counts.pending,
    'Cash Handovers': data?.unverified,
    Complaints: data?.issues,
  }
  return (
    <div className="navigation">
      <div className="brand">
        <BrandLogo />
        {!small && (
          <div>
            <strong>
              Ikhlas E Khidmat
              <br />
              Charitable
            </strong>
            <small>In The Service of Humanity</small>
          </div>
        )}
      </div>
      <nav aria-label={t('Main navigation')}>
        {groups.map(([title, entries]) => {
          const visible = entries.filter(
            ([name]) =>
              name === 'Logout' ||
              (canAccess(user, pages[name].access) && !(preview && livePages.includes(name))),
          )
          return visible.length ? (
            <section key={title}>
              {!small && <h2>{t(title)}</h2>}
              {visible.map(([name, Icon]) => {
                const action = name === 'Logout' ? logout : () => navigate(name)
                const label = t(preview && name === 'Logout' ? 'Staff sign in' : name)
                return (
                  <Hint key={name} label={label}>
                    <button
                      aria-label={label}
                      aria-current={name === current ? 'page' : undefined}
                      onClick={action}
                      className="nav-item"
                    >
                      <Icon />
                      {!small && <span>{label}</span>}
                      {!small && !!badges[name] && <b>{badges[name]}</b>}
                    </button>
                  </Hint>
                )
              })}
            </section>
          ) : null
        })}
      </nav>
      <button
        className="nav-item collapse-button"
        aria-label={t(drawer ? 'Close navigation' : small ? 'Expand sidebar' : 'Collapse sidebar')}
        aria-expanded={drawer ? undefined : !small}
        onClick={toggle}
      >
        {small ? <PanelLeftOpen /> : <PanelLeftClose />}
        {!small && <span>{t(drawer ? 'Close navigation' : 'Collapse sidebar')}</span>}
      </button>
    </div>
  )
}
