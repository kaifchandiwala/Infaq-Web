import type { Metadata } from 'next'
import { locales } from '@/lib/format'
import './globals.css'
export const metadata: Metadata = {
  title: 'Dashboard | Ikhlas E Khidmat Charitable',
  icons: { icon: '/logo.png' },
  robots: { index: false, follow: false },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir={locales.en}>
      <body>{children}</body>
    </html>
  )
}
