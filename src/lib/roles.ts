/** Plain-language summary of what each fixed role can do. Mirrors the backend's role guards. */
export const roleGuide = [
  {
    key: 'admin',
    name: 'Administrator',
    summary: 'Runs the whole portal.',
    can: [
      'Everything a Head can do',
      'Add staff, change roles and deactivate accounts',
      'Reset staff passwords',
      'Change funds, box types and settings',
    ],
  },
  {
    key: 'head',
    name: 'Head',
    summary: 'Manages day-to-day operations.',
    can: [
      'Register donors and their Gallas',
      'Record and correct monthly collections',
      'See every collection recorded by any staff member',
      'See the dashboard and reports',
    ],
  },
  {
    key: 'collector',
    name: 'Collector',
    summary: 'Collects from any Galla box.',
    can: [
      'Record what was counted in any active box',
      'See only the collections they recorded themselves',
      'Follow up on boxes still to collect this month',
    ],
  },
] as const

export type RoleKey = (typeof roleGuide)[number]['key']

/** Same rule as the backend: at least 10 characters with a letter and a digit. */
export const strongEnough = (v: string) => v.length >= 10 && /[A-Za-z]/.test(v) && /\d/.test(v)
