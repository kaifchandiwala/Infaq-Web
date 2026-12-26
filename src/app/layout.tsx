import type { Metadata } from 'next'
import { LanguageProvider } from '@/i18n/provider'
import { language } from '@/i18n/server'
import { htmlLang } from '@/i18n/translate'
import './globals.css'
export const metadata: Metadata = {
  title: 'Dashboard | Ikhlas E Khidmat Charitable',
  icons: { icon: '/logo.png' },
  robots: { index: false, follow: false },
}
export default async function Layout({ children }: { children: React.ReactNode }) {
  const lang = await language()
  return (
    <html lang={htmlLang[lang]} dir="ltr">
      <body>
        <LanguageProvider initial={lang}>{children}</LanguageProvider>
      </body>
    </html>
  )
}
