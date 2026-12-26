import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { previewEnabled } from '@/features/auth/preview'
import { permissions } from '@/lib/routes'
import { ProfileApp } from '@/features/profile/profile-app'

export const metadata = { title: 'My Profile | Ikhlas E Khidmat Charitable' }

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const signedIn = (await cookies()).has('infaq-refresh')
  const preview = !signedIn && previewEnabled() && (await searchParams).preview === '1'
  if (!signedIn && !preview) redirect('/login?next=/profile')
  const sample = preview
    ? {
        id: 'preview',
        name: 'Kaif Chandiwala',
        mobile: '9800000101',
        roles: { admin: true, head: false, collector: false },
        permissions: [...permissions],
        status: 'ACTIVE' as const,
      }
    : null
  return <ProfileApp sample={sample} />
}
