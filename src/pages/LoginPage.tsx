import { useState, type FormEvent } from 'react'
import { api } from '../api'
import type { User } from '../types'

interface Props {
  notice: string
  onRetry?: () => void
  onLogin: (token: string, user: User) => void
}

export function LoginPage({ notice, onRetry, onLogin }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await api<{ token: string; user: User }>('/auth/login/', {
        method: 'POST',
        body: { username, password },
      })
      onLogin(result.token, result.user)
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <h1>Warehouse Manager</h1>
      {notice && <p className="message error">{notice}</p>}
      {onRetry && (
        <button className="secondary" onClick={onRetry}>
          Retry previous session
        </button>
      )}
      <form className="panel" onSubmit={submit}>
        <label>
          Username
          <input autoComplete="username" autoCapitalize="none" required value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && (
          <p className="message error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Log in'}
        </button>
        {busy && <p className="muted">A sleeping free server can take about a minute. Retry if this times out.</p>}
      </form>
    </main>
  )
}
