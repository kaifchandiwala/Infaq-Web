import type { Staff } from '@/features/dashboard/model'

/**
 * Who may open a page. The backend enforces the same rules on every API call;
 * this table only decides what the portal shows.
 *  - all:        Admin, Head and Collector
 *  - supervisor: Admin and Head
 *  - admin:      Admin only
 */
export type Access = 'all' | 'supervisor' | 'admin'

export const pages = {
  Dashboard: { path: '/', access: 'all', subtitle: '', loading: 'Loading dashboard…' },
  Donors: {
    path: '/donors',
    access: 'supervisor',
    subtitle: 'Register donors and manage their Gallas',
    loading: 'Loading donors…',
  },
  Collections: {
    path: '/collections',
    access: 'all',
    subtitle: 'Record the Sadka counted from each box',
    loading: 'Loading collections…',
  },
  Team: {
    path: '/team',
    access: 'admin',
    subtitle: 'Staff accounts and roles',
    loading: 'Loading team…',
  },
  'My Profile': {
    path: '/profile',
    access: 'all',
    subtitle: 'Your account details and password',
    loading: 'Loading profile…',
  },
} as const satisfies Record<string, { path: string; access: Access; subtitle: string; loading: string }>

export type PageName = keyof typeof pages

export function canAccess(user: Staff, access: Access) {
  if (access === 'admin') return user.roles.admin
  if (access === 'supervisor') return user.roles.admin || user.roles.head
  return true
}

export function pageFor(path: string): PageName {
  const match = (Object.keys(pages) as PageName[]).find((name) => pages[name].path === path)
  return match ?? 'Dashboard'
}

/** Paths a sign-in may return to. */
export const returnPaths: string[] = Object.values(pages)
  .map((p) => p.path)
  .filter((p) => p !== '/')
