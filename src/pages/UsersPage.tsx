import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { Modal } from '../components/Modal'
import type { Role, User } from '../types'

type Pending = { kind: 'password' | 'remove'; user: User }

export function UsersPage({ currentUser }: { currentUser: User }) {
  const [users, setUsers] = useState<User[]>([])
  const [form, setForm] = useState({ username: '', password: '', role: 'technician' as Role })
  const [pending, setPending] = useState<Pending | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [dialogError, setDialogError] = useState('')
  const [busy, setBusy] = useState(false)

  const reload = useCallback(
    () =>
      api<User[]>('/users/')
        .then(setUsers)
        .catch((e: Error) => setResult({ ok: false, text: e.message })),
    [],
  )
  useEffect(() => {
    void reload()
  }, [reload])

  const closeDialog = () => {
    setPending(null)
    setNewPassword('')
    setDialogError('')
  }

  /** Returns an error message, or '' on success. */
  const save = async (path: string, method: string, body: unknown, success: string) => {
    setBusy(true)
    setResult(null)
    try {
      await api(path, { method, body })
      setResult({ ok: true, text: success })
      await reload()
      return ''
    } catch (e) {
      return (e as Error).message
    } finally {
      setBusy(false)
    }
  }

  const showFailure = (text: string) => text && setResult({ ok: false, text })

  const create = async (event: FormEvent) => {
    event.preventDefault()
    const failure = await save('/users/', 'POST', form, `User ${form.username} created.`)
    if (failure) showFailure(failure)
    else setForm({ username: '', password: '', role: 'technician' })
  }

  const confirmPending = async (event: FormEvent) => {
    event.preventDefault()
    if (!pending) return
    const { kind, user } = pending
    const isSelf = user.id === currentUser.id
    const failure = await save(
      `/users/${user.id}/`,
      'PATCH',
      kind === 'password' ? { password: newPassword } : { is_active: false },
      kind === 'password' ? `Password reset for ${user.username}.` : `Access removed for ${user.username}.`,
    )
    if (failure) setDialogError(failure)
    else {
      closeDialog()
      // Resetting your own password revokes your token; the next request returns to login.
      if (isSelf) void reload()
    }
  }

  return (
    <>
      <h1>User administration</h1>
      {result && (
        <p className={`message ${result.ok ? 'success' : 'error'}`} role={result.ok ? 'status' : 'alert'}>
          {result.text}
        </p>
      )}

      <form className="panel narrow" onSubmit={create}>
        <h2>Create user</h2>
        <label>
          New username
          <input required minLength={3} maxLength={150} autoComplete="off" autoCapitalize="none" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </label>
        <label>
          Initial password
          <input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        <p className="muted">At least 12 characters, no spaces, not a common password.</p>
        <label>
          Role
          <select aria-label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
            <option value="technician">technician</option>
            <option value="auditor">auditor</option>
          </select>
        </label>
        <button type="submit" disabled={busy}>Create user</button>
      </form>

      <section className="panel">
        <h2>Accounts</h2>
        <ul className="user-list">
          {users.map((user) => (
            <li key={user.id} data-testid={`user-${user.username}`}>
              <div>
                <strong>{user.username}</strong>
                <span className="muted"> {user.is_active ? 'Active' : 'Access removed'}</span>
              </div>
              <div className="user-actions">
                {user.role === 'admin' ? (
                  <span>admin</span>
                ) : (
                  <select
                    aria-label={`Role for ${user.username}`}
                    value={user.role}
                    disabled={busy}
                    onChange={async (e) => {
                      const role = e.target.value
                      showFailure(await save(`/users/${user.id}/`, 'PATCH', { role }, `${user.username} is now ${role}.`))
                    }}
                  >
                    <option value="technician">technician</option>
                    <option value="auditor">auditor</option>
                  </select>
                )}
                {(user.role !== 'admin' || user.id === currentUser.id) && (
                  <button className="secondary" onClick={() => setPending({ kind: 'password', user })}>
                    Reset password
                  </button>
                )}
                {user.role !== 'admin' &&
                  (user.is_active ? (
                    <button className="danger" onClick={() => setPending({ kind: 'remove', user })}>
                      Remove access
                    </button>
                  ) : (
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={async () =>
                        showFailure(await save(`/users/${user.id}/`, 'PATCH', { is_active: true }, `Access restored for ${user.username}.`))
                      }
                    >
                      Restore access
                    </button>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {pending && (
        <Modal title={`${pending.kind === 'password' ? 'Reset password' : 'Remove access'}: ${pending.user.username}`} onClose={closeDialog}>
          <form onSubmit={confirmPending}>
            {pending.kind === 'password' ? (
              <label>
                New password
                <input required type="password" minLength={12} maxLength={128} autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </label>
            ) : (
              <p>This user is signed out and cannot log in again unless access is restored. Their stock history is kept.</p>
            )}
            {pending.kind === 'password' && <p className="muted">The user's current sessions will be signed out.</p>}
            {dialogError && <p className="message error" role="alert">{dialogError}</p>}
            <div className="actions">
              <button type="button" className="secondary" onClick={closeDialog} disabled={busy}>Cancel</button>
              <button type="submit" className={pending.kind === 'remove' ? 'danger' : ''} disabled={busy}>Confirm</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
