'use client'
import { ShieldAlert, TriangleAlert } from 'lucide-react'
import { useT } from '@/i18n/provider'

export function NoAccess() {
  const t = useT()
  return (
    <main className="gate">
      <section className="panel form state-panel">
        <ShieldAlert aria-hidden="true" />
        <h1>{t('No access')}</h1>
        <p>{t('Your access does not include this page. Ask the Administrator if you need it.')}</p>
      </section>
    </main>
  )
}

export function LoadFailed({ message, retry }: { message?: string; retry: () => void }) {
  const t = useT()
  return (
    <main className="gate">
      <section className="panel form state-panel">
        <TriangleAlert aria-hidden="true" />
        <h1>{t('Could not load this page')}</h1>
        <p role="alert">{t.message(message ?? 'Check your connection and try again.')}</p>
        <button className="solid" onClick={retry}>
          {t('Retry')}
        </button>
      </section>
    </main>
  )
}
