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
import { LogOut, UserRound } from 'lucide-react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { roleName, type Staff, type Dashboard } from '@/features/dashboard/model'
import { signOut } from '@/features/auth/actions'
import { Modal, Tooltips } from '@/components/ui/dialog'
import { DashboardLoader } from '@/components/ui/dashboard-loader'
import { canAccess, pageFor, pages, type PageName } from '@/lib/routes'
import { NoAccess } from '@/components/ui/states'
import { LanguageChoice, useT } from '@/i18n/provider'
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
  const t = useT()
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
          <h2>{t('Sign-out interrupted')}</h2>
          <p role="alert">{t('Check your connection and try again.')}</p>
          <button className="solid" onClick={logout}>
            {t('Retry sign out')}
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
  const allowed = canAccess(user, pages[pageFor(usePathname())].access)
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
      {allowed ? children : <NoAccess />}
    </>
  )
}
function Shell({ children }: { children: ReactNode }) {
  const t = useT()
  const [identity, identify] = useState<Identity | null>(null)
  const preview = identity?.preview ?? false
  const { logout, exit } = usePortalExit(preview)
  const path = usePathname()
  const [pending, startTransition] = useTransition()
  const [target, setTarget] = useState<PageName | null>(null)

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
  const current = pageFor(path)
  function navigate(page: PageName) {
    close()
    if (page === current) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    setTarget(page)
    startTransition(() => router.push(pages[page].path + (preview ? '?preview=1' : '')))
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
              (pending && target && target !== current && target !== 'Dashboard' ? (
                <DashboardLoader label={pages[target].loading} />
              ) : (
                children
              ))}
          </div>
          {popup === 'menu' && (
            <Modal title={t('Navigation')} drawer close={close}>
              {nav(true)}
            </Modal>
          )}
          {identity && popup === 'account' && (
            <Modal title={t('My Profile')} close={close}>
              <div className="form">
                <h3>{identity.user.name}</h3>
                <p>
                  {t(roleName(identity.user))}
                  {preview ? ' · ' + t('Sample account') : ''}
                </p>
                <LanguageChoice />
                {current !== 'My Profile' && (
                  <button className="ghost" onClick={() => navigate('My Profile')}>
                    <UserRound size={16} />
                    {t('Open my profile')}
                  </button>
                )}
                <button className="solid" onClick={logout}>
                  <LogOut />
                  {t(preview ? 'Staff sign in' : 'Sign out')}
                </button>
              </div>
            </Modal>
          )}
        </div>
      </IdentityContext.Provider>
    </ShellContext.Provider>
  )
}
