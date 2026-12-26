import type { Staff } from '@/features/dashboard/model'

/** What the Admin can switch on for a Head or a collector. The Admin always has all of it. */
export const permissions = [
  'VIEW_ALL',
  'MANAGE_DONORS',
  'RESET_DONOR_PIN',
  'ASSIGN_GALLAS',
  'RECEIVE_CASH',
  'CORRECT_ENTRIES',
  'ANSWER_ISSUES',
  'SEND_ANNOUNCEMENTS',
  'VIEW_REPORTS',
  'CLOSE_MONTH',
  'MANAGE_COLLECTORS',
] as const
export type Permission = (typeof permissions)[number]

/**
 * Who may open a page. The backend enforces the same rules on every API call;
 * this table only decides what the portal shows.
 *  - all:         every staff account
 *  - admin:       Admin only
 *  - permissions: anyone with at least one of them
 */
export type Access = 'all' | 'admin' | readonly Permission[]

export const pages = {
  Dashboard: { path: '/', access: 'all', subtitle: '', loading: 'Loading dashboard…' },
  Donors: {
    path: '/donors',
    access: ['VIEW_ALL'],
    subtitle: 'Register donors and manage their Gallas',
    loading: 'Loading donors…',
  },
  Gallas: {
    path: '/gallas',
    access: 'all',
    subtitle: 'Every Galla and who collects it',
    loading: 'Loading Gallas…',
  },
  Collections: {
    path: '/collections',
    access: 'all',
    subtitle: 'Record the Sadka counted from each box',
    loading: 'Loading collections…',
  },
  'Cash Handovers': {
    path: '/cash',
    access: 'all',
    subtitle: 'Cash given by collectors and received by Heads',
    loading: 'Loading cash…',
  },
  Complaints: {
    path: '/complaints',
    access: ['ANSWER_ISSUES'],
    subtitle: 'Problems donors reported about their entries',
    loading: 'Loading complaints…',
  },
  Announcements: {
    path: '/announcements',
    access: ['SEND_ANNOUNCEMENTS'],
    subtitle: 'Messages to every donor',
    loading: 'Loading announcements…',
  },
  Reports: {
    path: '/reports',
    access: ['VIEW_REPORTS', 'CLOSE_MONTH'],
    subtitle: 'Totals by month, fund, collector and area',
    loading: 'Loading reports…',
  },
  Team: {
    path: '/team',
    access: ['MANAGE_COLLECTORS'],
    subtitle: 'Staff accounts, roles and access',
    loading: 'Loading team…',
  },
  Settings: {
    path: '/settings',
    access: 'admin',
    subtitle: 'Helplines, funds, Galla types and activity',
    loading: 'Loading settings…',
  },
  'My Profile': {
    path: '/profile',
    access: 'all',
    subtitle: 'Your account details and password',
    loading: 'Loading profile…',
  },
} as const satisfies Record<string, { path: string; access: Access; subtitle: string; loading: string }>

export type PageName = keyof typeof pages

/** Pages that need the live server; the sample data does not cover them. */
export const livePages: readonly PageName[] = [
  'Gallas',
  'Cash Handovers',
  'Complaints',
  'Announcements',
  'Reports',
  'Settings',
]

export const can = (user: Staff, permission: Permission) => user.permissions.includes(permission)

export function canAccess(user: Staff, access: Access) {
  if (access === 'all') return true
  if (access === 'admin') return user.roles.admin
  return access.some((permission) => can(user, permission))
}

export function pageFor(path: string): PageName {
  const match = (Object.keys(pages) as PageName[]).find((name) => pages[name].path === path)
  return match ?? 'Dashboard'
}

/** Paths a sign-in may return to. */
export const returnPaths: string[] = Object.values(pages)
  .map((p) => p.path)
  .filter((p) => p !== '/')
