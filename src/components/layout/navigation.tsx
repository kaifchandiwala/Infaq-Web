import { BrandLogo } from '@/components/ui/brand-logo'
import {
  House,
  Users,
  ClipboardCheck,
  ClipboardClock,
  HandCoins,
  PanelLeftClose,
  PanelLeftOpen,
  UserRound,
  LogOut,
  type LucideIcon,
} from 'lucide-react'
import { supervisor, type Dashboard, type Staff } from '@/features/dashboard/model'
import { Hint } from '@/components/ui/dialog'
type Entry = [string, LucideIcon, ('staff' | 'admin')?]
const groups: [string, Entry[]][] = [
  ['Overview', [['Dashboard', House, 'staff']]],
  [
    'Management',
    [
      ['Donors', Users],
      ['Collections', ClipboardCheck, 'staff'],
      ['Pending Collections', ClipboardClock, 'staff'],
      ['Cash Handovers', HandCoins, 'staff'],
    ],
  ],
  [
    'Account',
    [
      ['My Profile', UserRound, 'staff'],
      ['Logout', LogOut, 'staff'],
    ],
  ],
]
export function Sidebar({
  user,
  data,
  small,
  drawer,
  toggle,
  account,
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
  account: () => void
  logout: () => void
  navigate: (
    page: 'Dashboard' | 'Donors' | 'Collections' | 'Pending Collections',
  ) => void
  current: 'Dashboard' | 'Donors' | 'Collections'
  preview: boolean
}) {
  const badges: Record<string, number | undefined> = {
    'Pending Collections': data?.counts.pending,
    'Cash Handovers': data?.unverified ?? undefined,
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
          const visible = entries.filter(([, , role]) =>
            role === 'admin' ? user.roles.admin : role === 'staff' || supervisor(user),
          )
          return visible.length ? (
            <section key={title}>
              {!small && <h2>{title}</h2>}
              {visible.map(([name, Icon]) => {
                const action =
                  name === 'Dashboard' ||
                  name === 'Donors' ||
                  name === 'Collections' ||
                  name === 'Pending Collections'
                    ? () => navigate(name)
                    : name === 'My Profile'
                      ? account
                      : name === 'Logout'
                        ? logout
                        : undefined
                const label = preview && name === 'Logout' ? 'Staff sign in' : name
                return (
                  <Hint key={name} label={action ? label : label + ' · Coming soon'}>
                    <button
                      aria-label={label}
                      aria-current={name === current ? 'page' : undefined}
                      aria-disabled={!action}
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
