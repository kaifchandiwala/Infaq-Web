import { ShieldAlert, TriangleAlert } from 'lucide-react'

export function NoAccess() {
  return (
    <main className="gate">
      <section className="panel form state-panel">
        <ShieldAlert aria-hidden="true" />
        <h1>No access</h1>
        <p>Your role does not include this page. Ask an Administrator if you need it.</p>
      </section>
    </main>
  )
}

export function LoadFailed({ message, retry }: { message?: string; retry: () => void }) {
  return (
    <main className="gate">
      <section className="panel form state-panel">
        <TriangleAlert aria-hidden="true" />
        <h1>Could not load this page</h1>
        <p role="alert">{message ?? 'Check your connection and try again.'}</p>
        <button className="solid" onClick={retry}>
          Retry
        </button>
      </section>
    </main>
  )
}
