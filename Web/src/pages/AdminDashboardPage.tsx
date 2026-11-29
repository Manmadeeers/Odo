import { useEffect, useMemo, useState } from 'react'
import { adminApi, type ManagedUser } from '../api/admin-api'
import type { UserRole } from '../api/auth-api'
import { useAuth } from '../auth/useAuth'
import { AppHeader } from '../components/app/AppHeader'
import { FormStatus } from '../components/ui/FormStatus'
import { getErrorMessage } from '../lib/forms'

type RoleFilter = 'all' | UserRole

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

export function AdminDashboardPage() {
  const { user: currentUser, runAuthenticated } = useAuth()
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    void runAuthenticated(adminApi.listUsers)
      .then((loadedUsers) => {
        if (active) setUsers(loadedUsers)
      })
      .catch((loadError: unknown) => {
        if (active) setError(getErrorMessage(loadError))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [runAuthenticated])

  const totals = useMemo(
    () => ({
      users: users.length,
      admins: users.filter((user) => user.role === 'admin').length,
      unverified: users.filter((user) => !user.emailVerified).length,
    }),
    [users],
  )

  const visibleUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return users.filter(
      (user) =>
        (roleFilter === 'all' || user.role === roleFilter) &&
        (!normalizedSearch ||
          user.email.toLowerCase().includes(normalizedSearch)),
    )
  }, [roleFilter, search, users])

  async function handleRoleChange(user: ManagedUser, role: UserRole) {
    if (user.role === role) return

    setPendingUserId(user.id)
    setError(null)
    setStatus(null)

    try {
      const updatedUser = await runAuthenticated((accessToken) =>
        adminApi.updateUserRole(accessToken, user.id, role),
      )
      setUsers((currentUsers) =>
        currentUsers.map((candidate) =>
          candidate.id === updatedUser.id ? updatedUser : candidate,
        ),
      )
      setStatus(
        `${updatedUser.email} is now ${role === 'admin' ? 'an admin' : 'a user'}.`,
      )
    } catch (updateError: unknown) {
      setError(getErrorMessage(updateError))
    } finally {
      setPendingUserId(null)
    }
  }

  async function handleDelete(user: ManagedUser) {
    const confirmed = window.confirm(
      `Delete ${user.email}? This permanently removes their account and sessions.`,
    )
    if (!confirmed) return

    setPendingUserId(user.id)
    setError(null)
    setStatus(null)

    try {
      await runAuthenticated((accessToken) =>
        adminApi.deleteUser(accessToken, user.id),
      )
      setUsers((currentUsers) =>
        currentUsers.filter((candidate) => candidate.id !== user.id),
      )
      setStatus(`${user.email} was deleted.`)
    } catch (deleteError: unknown) {
      setError(getErrorMessage(deleteError))
    } finally {
      setPendingUserId(null)
    }
  }

  return (
    <main className="admin-page">
      <AppHeader />

      <div className="admin-content">
        <section className="admin-intro">
          <div>
            <p className="eyebrow">Administration</p>
            <h1>User dashboard</h1>
            <p>Review access, verification status, and account roles.</p>
          </div>
          <div className="admin-current-user">
            <span>Signed in as</span>
            <strong>{currentUser?.email}</strong>
          </div>
        </section>

        <section className="admin-stats" aria-label="User summary">
          <article className="stat-card">
            <span>Total users</span>
            <strong>{isLoading ? '—' : totals.users}</strong>
          </article>
          <article className="stat-card">
            <span>Admins</span>
            <strong>{isLoading ? '—' : totals.admins}</strong>
          </article>
          <article className="stat-card">
            <span>Awaiting verification</span>
            <strong>{isLoading ? '—' : totals.unverified}</strong>
          </article>
        </section>

        <section className="users-panel" aria-labelledby="users-heading">
          <div className="users-panel-heading">
            <div>
              <p className="eyebrow">Directory</p>
              <h2 id="users-heading">All users</h2>
            </div>
            <div className="user-filters">
              <label className="search-field">
                <span className="sr-only">Search users by email</span>
                <input
                  type="search"
                  placeholder="Search by email"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <label>
                <span className="sr-only">Filter users by role</span>
                <select
                  value={roleFilter}
                  onChange={(event) =>
                    setRoleFilter(event.target.value as RoleFilter)
                  }
                >
                  <option value="all">All roles</option>
                  <option value="admin">Admins</option>
                  <option value="user">Users</option>
                </select>
              </label>
            </div>
          </div>

          {status && <FormStatus tone="success">{status}</FormStatus>}
          {error && <FormStatus tone="error">{error}</FormStatus>}

          {isLoading ? (
            <div className="table-state" role="status">
              <span className="spinner" aria-hidden="true" />
              Loading users…
            </div>
          ) : visibleUsers.length === 0 ? (
            <div className="table-state">
              <strong>No users found</strong>
              <span>Try changing your search or role filter.</span>
            </div>
          ) : (
            <div className="users-table-wrap">
              <table className="users-table">
                <thead>
                  <tr>
                    <th scope="col">User</th>
                    <th scope="col">Status</th>
                    <th scope="col">Joined</th>
                    <th scope="col">Role</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visibleUsers.map((user) => {
                    const isCurrentUser = user.id === currentUser?.id
                    const isPending = pendingUserId === user.id

                    return (
                      <tr key={user.id}>
                        <td>
                          <div className="user-identity">
                            <span className="user-avatar" aria-hidden="true">
                              {user.email.charAt(0).toUpperCase()}
                            </span>
                            <span>
                              <strong>{user.email}</strong>
                              {isCurrentUser && <small>You</small>}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span
                            className={`status-badge ${
                              user.emailVerified ? 'verified' : 'unverified'
                            }`}
                          >
                            {user.emailVerified ? 'Verified' : 'Unverified'}
                          </span>
                        </td>
                        <td>
                          {dateFormatter.format(new Date(user.createdAt))}
                        </td>
                        <td>
                          <select
                            className="role-select"
                            aria-label={`Role for ${user.email}`}
                            value={user.role}
                            disabled={isCurrentUser || isPending}
                            onChange={(event) =>
                              void handleRoleChange(
                                user,
                                event.target.value as UserRole,
                              )
                            }
                          >
                            <option value="user">User</option>
                            <option value="admin">Admin</option>
                          </select>
                        </td>
                        <td className="user-actions-cell">
                          <button
                            className="delete-user-button"
                            type="button"
                            disabled={isCurrentUser || isPending}
                            aria-label={`Delete ${user.email}`}
                            title={
                              isCurrentUser
                                ? 'You cannot delete your own account'
                                : `Delete ${user.email}`
                            }
                            onClick={() => void handleDelete(user)}
                          >
                            {isPending ? 'Working…' : 'Delete'}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
