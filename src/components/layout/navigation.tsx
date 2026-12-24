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
  type LucideIcon,
} from 'lucide-react'
import type { Dashboard, Staff } from '@/features/dashboard/model'
import { Hint } from '@/components/ui/dialog'
import { canAccess, pages, type PageName } from '@/lib/routes'
type Entry = [PageName | 'Logout', LucideIcon]
const groups: [string, Entry[]][] = [
  ['Overview', [['Dashboard', House]]],
  [
    'Management',
    [
      ['Donors', Users],
      ['Collections', ClipboardCheck],
    ],
  ],
  ['Administration', [['Team', ShieldCheck]]],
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
  const badges: Record<string, number | undefined> = {
    Collections: data?.counts.pending,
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
      <nav aria-label="Main navigation">
        {groups.map(([title, entries]) => {
          const visible = entries.filter(
            ([name]) => name === 'Logout' || canAccess(user, pages[name].access),
          )
          return visible.length ? (
            <section key={title}>
              {!small && <h2>{title}</h2>}
              {visible.map(([name, Icon]) => {
                const action = name === 'Logout' ? logout : () => navigate(name)
                const label = preview && name === 'Logout' ? 'Staff sign in' : name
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
        aria-label={drawer ? 'Close navigation' : small ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={drawer ? undefined : !small}
        onClick={toggle}
      >
        {small ? <PanelLeftOpen /> : <PanelLeftClose />}
        {!small && <span>{drawer ? 'Close navigation' : 'Collapse sidebar'}</span>}
      </button>
    </div>
  )
}
