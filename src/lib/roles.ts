import type { Permission } from './routes'

/** Plain-language summary of what each role can do. Mirrors the backend's access rules. */
export const roleGuide = [
  {
    key: 'admin',
    name: 'Administrator',
    summary: 'Runs the whole portal.',
    can: [
      'Everything a Head can do',
      'Add staff and decide what each person can do',
      'Give Gallas to collectors',
      'Change donation types, Galla types and settings',
      'Reopen a closed month',
    ],
  },
  {
    key: 'head',
    name: 'Head',
    summary: 'Manages day-to-day operations.',
    can: [
      'Register donors and their Gallas',
      'Receive cash from collectors',
      'Correct entries and answer complaints',
      'See the dashboard and reports',
    ],
  },
  {
    key: 'collector',
    name: 'Collector',
    summary: 'Collects from the Gallas given to them.',
    can: [
      'See only their own Gallas and entries',
      'Record what was counted in each of their boxes',
      'Give the collected cash to a Head or the Admin',
    ],
  },
] as const

export type RoleKey = (typeof roleGuide)[number]['key']

/** The switches the Admin sets for one person. */
export const accessGuide: readonly { key: Permission; name: string }[] = [
  { key: 'VIEW_ALL', name: 'See all donors, Gallas and entries' },
  { key: 'MANAGE_DONORS', name: 'Add and change donors and Gallas' },
  { key: 'RESET_DONOR_PIN', name: 'Reset a donor’s PIN' },
  { key: 'ASSIGN_GALLAS', name: 'Assign Gallas to collectors' },
  { key: 'RECEIVE_CASH', name: 'Receive cash from collectors' },
  { key: 'CORRECT_ENTRIES', name: 'Record for others and correct entries' },
  { key: 'ANSWER_ISSUES', name: 'Answer complaints' },
  { key: 'SEND_ANNOUNCEMENTS', name: 'Send announcements to donors' },
  { key: 'VIEW_REPORTS', name: 'See the dashboard and reports' },
  { key: 'CLOSE_MONTH', name: 'Close a month' },
  { key: 'MANAGE_COLLECTORS', name: 'Add collectors and reset their passwords' },
]

/** What a new Head starts with. The Admin can change it. */
export const headAccess = accessGuide
  .map((a) => a.key)
  .filter((key) => key !== 'ASSIGN_GALLAS' && key !== 'MANAGE_COLLECTORS')

/** Every other switch needs VIEW_ALL, so they go on and off together. */
export function toggleAccess(now: readonly string[], key: Permission): string[] {
  if (now.includes(key)) return key === 'VIEW_ALL' ? [] : now.filter((k) => k !== key)
  return [...new Set([...now, 'VIEW_ALL', key])]
}

/** Same rule as the backend: at least 10 characters with a letter and a digit. */
export const strongEnough = (v: string) => v.length >= 10 && /[A-Za-z]/.test(v) && /\d/.test(v)
