'use client'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useTransition,
  useState,
  type ReactNode,
} from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { roleName, type Staff, type Dashboard } from '@/features/dashboard/model'
import { signOut } from '@/features/auth/actions'
import { Modal, Tooltips } from '@/components/ui/dialog'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { Sidebar } from './navigation'
import { Header, type DashboardControls } from './header'

type Identity = { user: Staff; preview: boolean; data?: Dashboard }
const IdentityContext = createContext<Identity | null>(null)
const ShellContext = createContext<{
  identify: (value: Identity) => void
  dark: boolean
  toggle: () => void
  menu: () => void
  profile: () => void
} | null>(null)
export const usePortalIdentity = () => useContext(IdentityContext)
export function PortalProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={client}>
      <Tooltips delayDuration={180}>
        <Shell>{children}</Shell>
      </Tooltips>
    </QueryClientProvider>
  )
}

export function usePortalExit(preview: boolean) {
  const [state, setState] = useState<'ready' | 'leaving' | 'failed'>('ready')
  async function logout() {
    setState('leaving')
    if (preview) {
      window.location.replace('/login')
      return
    }
    try {
      const reason = await signOut()
      window.location.replace('/login?reason=' + reason)
    } catch {
      setState('failed')
    }
  }
  const exit =
    state === 'leaving' ? (
      <DashboardLoader signingOut />
    ) : state === 'failed' ? (
      <div className="gate">
        <div className="panel form">
          <h2>Sign-out interrupted</h2>
          <p role="alert">Check your connection and retry.</p>
          <button className="solid" onClick={logout}>
            Retry sign out
          </button>
        </div>
      </div>
    ) : null
  return { logout, exit }
}

export function PortalFrame({
  user,
  preview,
  controls,
  data,
  children,
}: {
  user: Staff
  preview: boolean
  logout: () => void
  controls?: DashboardControls
  data?: Dashboard
  children: ReactNode
}) {
  const shell = useContext(ShellContext)!
  const { identify } = shell
  useLayoutEffect(() => identify({ user, preview, data }), [identify, user, preview, data])
  return (
    <>
      <Header
        user={user}
        preview={preview}
        controls={controls}
        dark={shell.dark}
        toggle={shell.toggle}
        menu={shell.menu}
        profile={shell.profile}
      />
      {children}
    </>
  )
}
function Shell({ children }: { children: ReactNode }) {
  const [identity, identify] = useState<Identity | null>(null)
  const preview = identity?.preview ?? false
  const { logout, exit } = usePortalExit(preview)
  const path = usePathname()
  const [pending, startTransition] = useTransition()
  const [target, setTarget] = useState('')

  const router = useRouter()
  const [popup, setPopup] = useState<'menu' | 'account' | null>(null)
  const [dark, setDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark',
  )
  const [small, setSmall] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.rail === 'small',
  )
  const close = () => setPopup(null)
  const account = () => setPopup('account')
  const current =
    path === '/collections'
      ? 'Collections'
      : path === '/'
        ? 'Dashboard'
        : 'Donors'
  function navigate(
    page: 'Dashboard' | 'Donors' | 'Collections' | 'Pending Collections',
  ) {
    close()
    if (page === current) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    setTarget(page === 'Pending Collections' ? 'Collections' : page)
    startTransition(() =>
      router.push(
        page === 'Pending Collections'
          ? '/collections?view=pending' + (preview ? '&preview=1' : '')
          : (page === 'Dashboard'
              ? '/'
              : page === 'Donors'
                ? '/donors'
                : '/collections') + (preview ? '?preview=1' : ''),
      ),
    )
  }
  const nav = (drawer = false) =>
    identity && (
      <Sidebar
        user={identity.user}
        data={identity.data}
        small={!drawer && small}
        drawer={drawer}
        toggle={
          drawer
            ? close
            : () => {
                document.documentElement.dataset.rail = small ? 'full' : 'small'
                setSmall(!small)
              }
        }
        account={account}
        logout={logout}
        navigate={navigate}
        current={current}
        preview={preview}
      />
    )
  const toggle = () => {
    document.documentElement.dataset.theme = dark ? 'light' : 'dark'
    setDark(!dark)
  }
  return (
    <ShellContext.Provider
      value={{ identify, dark, toggle, menu: () => setPopup('menu'), profile: account }}
    >
      <IdentityContext.Provider value={identity}>
        <div
          className={identity ? 'workspace' + (small ? ' collapsed' : '') : undefined}
          data-theme={dark ? 'dark' : 'light'}
        >
          {identity && <aside>{nav()}</aside>}
          <div className={identity ? 'main' : undefined}>
            {exit ??
              (pending && target !== current && target !== 'Dashboard' ? (
                <DashboardLoader
                  label={
                    target === 'Collections'
                      ? 'Loading collections…'
                      : 'Loading donors…'
                  }
                />
              ) : (
                children
              ))}
          </div>
          {popup === 'menu' && (
            <Modal title="Navigation" drawer close={close}>
              {nav(true)}
            </Modal>
          )}
          {identity && popup === 'account' && (
            <Modal title="My Profile" close={close}>
              <div className="form">
                <h3>{identity.user.name}</h3>
                <p>
                  {roleName(identity.user)}
                  {preview ? ' · Sample account' : ''}
                </p>
                <button className="solid" onClick={logout}>
                  <LogOut />
                  {preview ? 'Staff sign in' : 'Sign out'}
                </button>
              </div>
            </Modal>
          )}
        </div>
      </IdentityContext.Provider>
    </ShellContext.Provider>
  )
}
