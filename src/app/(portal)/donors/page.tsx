import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { previewEnabled } from '@/features/auth/preview'
import { DonorsApp } from '@/features/donors/donors-app'
import './donors.css'

export const metadata = { title: 'Donors | Ikhlas E Khidmat Charitable' }
export default async function Donors({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string; add?: string; galla?: string }>
}) {
  const params = await searchParams
  const signedIn = (await cookies()).has('infaq-refresh')
  const preview = !signedIn && previewEnabled() && params.preview === '1'
  if (!signedIn && !preview) redirect('/login?next=/donors')
  const sample = preview ? (await import('@/features/donors/preview')).sampleDirectory() : null
  return <DonorsApp sample={sample} add={params.add === '1'} galla={params.galla === '1'} />
}
