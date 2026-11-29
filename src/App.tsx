import { useCallback, useEffect, useState } from 'react'
import { api, setUnauthorizedHandler, tokenStore } from './api'
import { DashboardPage } from './pages/DashboardPage'
import { LoginPage } from './pages/LoginPage'
import { MapPage } from './pages/MapPage'
import { ShuttlePage } from './pages/ShuttlePage'
import { UsersPage } from './pages/UsersPage'
import { canManageUsers, canViewDashboard, type Role, type User } from './types'

const PAGES = [
  { id: 'map', label: 'Map', allowed: (_: Role) => true },
  { id: 'shuttle', label: 'Shuttle', allowed: (_: Role) => true },
  { id: 'dashboard', label: 'Dashboard', allowed: canViewDashboard },
  { id: 'users', label: 'Users', allowed: canManageUsers },
]

const currentHash = () => window.location.hash.replace('#', '') || 'map'

export function App() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(() => Boolean(tokenStore.get()))
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState(currentHash)

  const endSession = useCallback((message: string) => {
    tokenStore.clear()
    setUser(null)
    setChecking(false)
    setNotice(message)
  }, [])

  const restoreSession = useCallback(() => {
    if (!tokenStore.get()) return
    setChecking(true)
    setNotice('')
    api<User>('/auth/me/')
      .then((me) => {
        setUser(me)
        setChecking(false)
      })
      .catch((e: Error) => {
        setChecking(false)
        if (tokenStore.get()) setNotice(e.message)
      })
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => endSession('Your session ended. Please log in again.'))
    restoreSession()
    const onHashChange = () => setPage(currentHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [endSession, restoreSession])

  // An admin can change a role during a session, so re-read it regularly.
  const userId = user?.id
  useEffect(() => {
    if (userId === undefined) return
    const timer = window.setInterval(() => {
      if (!document.hidden) api<User>('/auth/me/').then(setUser).catch(() => {})
    }, 5000)
    return () => window.clearInterval(timer)
  }, [userId])

  const logout = async () => {
    try {
      await api('/auth/logout/', { method: 'POST' })
      endSession('')
    } catch {
      endSession('Logged out on this device. The server could not be reached.')
    }
  }

  if (checking) return <p className="centered">Loading… the free server can take about a minute to wake.</p>

  if (!user) {
    return (
      <LoginPage
        notice={notice}
        onRetry={tokenStore.get() ? restoreSession : undefined}
        onLogin={(token, me) => {
          tokenStore.set(token)
          setNotice('')
          window.location.hash = 'map'
          setUser(me)
        }}
      />
    )
  }

  const allowedPages = PAGES.filter((p) => p.allowed(user.role))
  // A page the role cannot open falls back to the map. The API enforces access too.
  const active = allowedPages.some((p) => p.id === page) ? page : 'map'

  return (
    <>
      <header>
        <strong className="brand">Warehouse Manager</strong>
        <div className="account">
          <span data-testid="current-user">
            {user.username} · {user.role}
          </span>
          <button className="secondary" onClick={logout}>
            Log out
          </button>
        </div>
        <nav aria-label="Main">
          {allowedPages.map((p) => (
            <a key={p.id} href={`#${p.id}`} aria-current={active === p.id ? 'page' : undefined}>
              {p.label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        {active === 'map' && <MapPage role={user.role} />}
        {active === 'shuttle' && <ShuttlePage />}
        {active === 'dashboard' && <DashboardPage />}
        {active === 'users' && <UsersPage currentUser={user} />}
      </main>
    </>
  )
}
