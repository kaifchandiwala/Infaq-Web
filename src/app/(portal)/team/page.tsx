import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { previewEnabled } from '@/features/auth/preview'
import { TeamApp } from '@/features/team/team-app'

export const metadata = { title: 'Team | Ikhlas E Khidmat Charitable' }

export default async function Page({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const signedIn = (await cookies()).has('infaq-refresh')
  const preview = !signedIn && previewEnabled() && (await searchParams).preview === '1'
  if (!signedIn && !preview) redirect('/login?next=/team')
  const sample = preview ? (await import('@/features/team/preview')).sampleTeam() : null
  return <TeamApp sample={sample} />
}
