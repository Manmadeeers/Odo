import { useEffect, useMemo, useState } from 'react'
import { adminApi, type ManagedUser } from '../api/admin-api'
import type { UserRole } from '../api/auth-api'
import { useAuth } from '../auth/useAuth'
import { AppHeader } from '../components/app/AppHeader'
import { FormStatus } from '../components/ui/FormStatus'
import { getErrorMessage } from '../lib/forms'
import { useLocale } from '../i18n/useLocale'

type RoleFilter = 'all' | UserRole

export function AdminDashboardPage() {
  const { user: currentUser, runAuthenticated } = useAuth()
  const { locale, t, localizeMessage } = useLocale()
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
        if (active) setError(localizeMessage(getErrorMessage(loadError)))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [localizeMessage, runAuthenticated])

  const dateFormatter = new Intl.DateTimeFormat(
    locale === 'ru' ? 'ru-RU' : 'en',
    { year: 'numeric', month: 'short', day: 'numeric' },
  )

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
        t(
          role === 'admin' ? 'admin.roleChangedAdmin' : 'admin.roleChangedUser',
          { email: updatedUser.email },
        ),
      )
    } catch (updateError: unknown) {
      setError(localizeMessage(getErrorMessage(updateError)))
    } finally {
      setPendingUserId(null)
    }
  }

  async function handleDelete(user: ManagedUser) {
    const confirmed = window.confirm(
      t('admin.deleteConfirm', { email: user.email }),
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
      setStatus(t('admin.deleted', { email: user.email }))
    } catch (deleteError: unknown) {
      setError(localizeMessage(getErrorMessage(deleteError)))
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
            <p className="eyebrow">{t('admin.eyebrow')}</p>
            <h1>{t('admin.title')}</h1>
            <p>{t('admin.description')}</p>
          </div>
          <div className="admin-current-user">
            <span>{t('admin.signedInAs')}</span>
            <strong>{currentUser?.email}</strong>
          </div>
        </section>

        <section className="admin-stats" aria-label={t('admin.summary')}>
          <article className="stat-card">
            <span>{t('admin.totalUsers')}</span>
            <strong>{isLoading ? '—' : totals.users}</strong>
          </article>
          <article className="stat-card">
            <span>{t('admin.admins')}</span>
            <strong>{isLoading ? '—' : totals.admins}</strong>
          </article>
          <article className="stat-card">
            <span>{t('admin.awaitingVerification')}</span>
            <strong>{isLoading ? '—' : totals.unverified}</strong>
          </article>
        </section>

        <section className="users-panel" aria-labelledby="users-heading">
          <div className="users-panel-heading">
            <div>
              <p className="eyebrow">{t('admin.directory')}</p>
              <h2 id="users-heading">{t('admin.allUsers')}</h2>
            </div>
            <div className="user-filters">
              <label className="search-field">
                <span className="sr-only">{t('admin.searchLabel')}</span>
                <input
                  type="search"
                  placeholder={t('admin.searchPlaceholder')}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <label>
                <span className="sr-only">{t('admin.filterLabel')}</span>
                <select
                  value={roleFilter}
                  onChange={(event) =>
                    setRoleFilter(event.target.value as RoleFilter)
                  }
                >
                  <option value="all">{t('admin.allRoles')}</option>
                  <option value="admin">{t('admin.admins')}</option>
                  <option value="user">{t('admin.users')}</option>
                </select>
              </label>
            </div>
          </div>

          {status && <FormStatus tone="success">{status}</FormStatus>}
          {error && <FormStatus tone="error">{error}</FormStatus>}

          {isLoading ? (
            <div className="table-state" role="status">
              <span className="spinner" aria-hidden="true" />
              {t('admin.loading')}
            </div>
          ) : visibleUsers.length === 0 ? (
            <div className="table-state">
              <strong>{t('admin.noneFound')}</strong>
              <span>{t('admin.changeFilter')}</span>
            </div>
          ) : (
            <div className="users-table-wrap">
              <table className="users-table">
                <thead>
                  <tr>
                    <th scope="col">{t('admin.user')}</th>
                    <th scope="col">{t('admin.status')}</th>
                    <th scope="col">{t('admin.joined')}</th>
                    <th scope="col">{t('admin.role')}</th>
                    <th scope="col">
                      <span className="sr-only">{t('admin.actions')}</span>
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
                              {isCurrentUser && <small>{t('admin.you')}</small>}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span
                            className={`status-badge ${
                              user.emailVerified ? 'verified' : 'unverified'
                            }`}
                          >
                            {user.emailVerified
                              ? t('admin.verified')
                              : t('admin.unverified')}
                          </span>
                        </td>
                        <td>
                          {dateFormatter.format(new Date(user.createdAt))}
                        </td>
                        <td>
                          <select
                            className="role-select"
                            aria-label={t('admin.roleFor', {
                              email: user.email,
                            })}
                            value={user.role}
                            disabled={isCurrentUser || isPending}
                            onChange={(event) =>
                              void handleRoleChange(
                                user,
                                event.target.value as UserRole,
                              )
                            }
                          >
                            <option value="user">{t('admin.user')}</option>
                            <option value="admin">{t('admin.admin')}</option>
                          </select>
                        </td>
                        <td className="user-actions-cell">
                          <button
                            className="delete-user-button"
                            type="button"
                            disabled={isCurrentUser || isPending}
                            aria-label={t('admin.deleteLabel', {
                              email: user.email,
                            })}
                            title={
                              isCurrentUser
                                ? t('admin.cannotDeleteSelf')
                                : t('admin.deleteLabel', { email: user.email })
                            }
                            onClick={() => void handleDelete(user)}
                          >
                            {isPending ? t('admin.working') : t('admin.delete')}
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
