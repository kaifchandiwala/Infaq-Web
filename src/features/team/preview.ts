import { sampleDirectory } from '@/features/donors/preview'
import { headAccess } from '@/lib/roles'
import type { Member } from './actions'

// Development fixtures only.
export function sampleTeam() {
  const { user } = sampleDirectory()
  const row = (
    id: string,
    name: string,
    mobile: string,
    roles: [boolean, boolean, boolean],
    boxes: number,
    extra: Partial<Member> = {},
  ): Member => ({
    id,
    name,
    mobile,
    isAdmin: roles[0],
    isHead: roles[1],
    isCollector: roles[2],
    status: 'ACTIVE',
    createdAt: '2026-11-01T10:00:00+05:30',
    assignedGallas: boxes,
    lastLoginAt: '2026-12-23T19:15:00+05:30',
    locked: false,
    permissions: roles[0] ? user.permissions : roles[1] ? headAccess : [],
    outstandingCash: roles[2] && boxes ? boxes * 45 : 0,
    ...extra,
  })
  const members: Member[] = [
    row(user.id, user.name, '9800000101', [true, false, false], 0),
    row('m-head', 'Maulana Tariq', '9800000102', [false, true, true], 40),
    row('m-a', 'Collector A', '9800000111', [false, false, true], 120),
    row('m-b', 'Collector B', '9800000112', [false, false, true], 110, { locked: true }),
    row('m-c', 'Collector C', '9800000113', [false, false, true], 130),
    row('m-d', 'Collector D', '9800000114', [false, false, true], 100, { lastLoginAt: null }),
    row('m-old', 'Yusuf Bhai', '9800000115', [false, false, true], 0, { status: 'INACTIVE' }),
  ]
  return { user, members }
}
