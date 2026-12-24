import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { returnPaths } from '@/lib/routes'
import { previewEnabled } from '@/features/auth/preview'
import { StaffSignIn } from '@/features/auth/staff-sign-in'
import { BrandLogo } from '@/components/ui/brand-logo'
import './login.css'

export const metadata = { title: 'Staff sign in | Ikhlas E Khidmat Charitable' }

const notices = new Map([
  ['expired', 'Your session expired. Sign in again to continue.'],
  ['forbidden', 'This account does not have Dashboard access. Contact your administrator.'],
  ['signed-out', 'You have signed out.'],
  ['local-only', 'Signed out on this device. The server could not confirm sign-out.'],
])

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; next?: string }>
}) {
  if ((await cookies()).has('infaq-refresh')) redirect('/')
  const { reason, next } = await searchParams
  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-art">
          <div className="login-brand">
            <BrandLogo />
            <div>
              <strong>
                Ikhlas E Khidmat
                <br />
                Charitable
              </strong>
              <p>In The Service of Humanity</p>
            </div>
          </div>
        </div>
        <StaffSignIn
          destination={
            next && returnPaths.includes(next) ? next : undefined
          }
          notice={notices.get(reason ?? '')}
          allowPreview={previewEnabled()}
        />
      </div>
    </main>
  )
}
