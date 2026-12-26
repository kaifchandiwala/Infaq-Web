'use client'
import { useRef, useState, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { CheckCircle2 } from 'lucide-react'
import { PortalFrame, usePortalExit } from '@/components/layout/portal'
import type { Staff } from '@/features/dashboard/model'
import { useT } from '@/i18n/provider'
import type { Result } from '@/services/guard'
import { DashboardLoader } from './dashboard-loader'
import { LoadFailed, NoAccess } from './states'

/** Loading, failure, sign-out and the page frame for a page that reads one server action. */
export function LivePage<T extends { user: Staff }>({
  query,
  loading,
  children,
}: {
  query: UseQueryResult<Result<T>>
  loading: string
  children: (data: T) => ReactNode
}) {
  const { exit, logout } = usePortalExit(false)
  if (exit) return exit
  const result = query.data
  if (query.isError && !result) return <LoadFailed retry={() => query.refetch()} />
  if (!result) return <DashboardLoader label={loading} />
  if (!result.ok && result.forbidden && result.user)
    return (
      <PortalFrame user={result.user} preview={false} logout={logout}>
        <NoAccess />
      </PortalFrame>
    )
  if (!result.ok) return <LoadFailed message={result.message} retry={() => query.refetch()} />
  return (
    <PortalFrame user={result.data.user} preview={false} logout={logout}>
      {children(result.data)}
    </PortalFrame>
  )
}

/** Runs one change at a time and keeps its error for the form. */
export function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const running = useRef(false)
  async function run<T>(work: () => Promise<Result<T>>, done: (data: T) => void) {
    if (running.current) return
    running.current = true
    setBusy(true)
    setError('')
    try {
      const result = await work()
      if (result.ok) done(result.data)
      else setError(result.message)
    } catch {
      setError('Could not confirm the change. Refresh and check before trying again.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}

export function Feedback({ text }: { text: string }) {
  const t = useT()
  return text ? (
    <p className="feedback" role="alert">
      {t.message(text)}
    </p>
  ) : null
}

/** The green line that confirms a finished change. */
export function Done({ text }: { text: string }) {
  return text ? (
    <p className="pill done-note" data-tone="good" role="status">
      <CheckCircle2 size={14} /> {text}
    </p>
  ) : null
}

export function MonthField({
  value,
  max,
  label,
  change,
}: {
  value: string
  max?: string
  label: string
  change: (month: string) => void
}) {
  return (
    <label className="month-badge">
      <span>{label}</span>
      <input
        type="month"
        aria-label={label}
        value={value}
        max={max}
        onChange={(e) => {
          const next = e.target.value
          if (/^\d{4}-(0[1-9]|1[0-2])$/.test(next) && (!max || next <= max)) change(next)
        }}
      />
    </label>
  )
}

export const phone = (m: string) => (m.length === 10 ? '+91 ' + m.slice(0, 5) + ' ' + m.slice(5) : m)
