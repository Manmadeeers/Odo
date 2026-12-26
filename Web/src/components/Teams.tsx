import { useEffect, useState, type FormEvent } from 'react'
import { teamsApi, type Team, type TeamMember } from '../api/teams-api'
import { useAuth } from '../auth/useAuth'
import { useLocale } from '../i18n/useLocale'
import { getErrorMessage } from '../lib/forms'
import { AddRiderForm } from './AddRiderForm'
import { FormStatus } from './ui/FormStatus'

export function Teams() {
  const { runAuthenticated } = useAuth()
  const { t, localizeMessage } = useLocale()
  const [teams, setTeams] = useState<Team[] | null>(null)
  const [error, setError] = useState<{ key: string; message: string } | null>(
    null,
  )
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [pending, setPending] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    runAuthenticated(teamsApi.list)
      .then((result) => {
        if (active) setTeams(result)
      })
      .catch(() => {
        if (active) setError({ key: 'load', message: '' })
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [runAuthenticated, attempt])

  const busy = loading || !!pending

  async function change(
    key: string,
    operation: (token: string) => Promise<Team | void>,
  ) {
    if (busy) return false
    setPending(key)
    setError(null)
    try {
      const updated = await runAuthenticated(operation)
      setTeams((current) => {
        if (!current) return current
        if (!updated) return current.filter((team) => team.id !== key)
        if (key === 'create') return [updated, ...current]
        return current.map((team) => (team.id === updated.id ? updated : team))
      })
      return true
    } catch (reason) {
      setError({ key, message: getErrorMessage(reason) })
      return false
    } finally {
      setPending(null)
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const name = String(new FormData(form).get('name') ?? '').trim()
    if (!name) return
    if (await change('create', (token) => teamsApi.create(token, name))) {
      form.reset()
    }
  }

  function deleteTeam(team: Team) {
    if (window.confirm(t('teams.deleteConfirm', { team: team.name }))) {
      void change(team.id, (token) => teamsApi.delete(token, team.id))
    }
  }

  function remove(team: Team, member: TeamMember) {
    if (
      window.confirm(
        t('teams.confirm', { rider: member.displayName, team: team.name }),
      )
    ) {
      void change(team.id, (token) =>
        teamsApi.remove(token, team.id, member.id),
      )
    }
  }

  return (
    <section className="teams-section" aria-label={t('teams.title')}>
      <div className="team-toolbar">
        <h2>{t('teams.mine')}</h2>
        <button
          className="button button-secondary"
          disabled={busy}
          onClick={() => {
            setError(null)
            setLoading(true)
            setAttempt(attempt + 1)
          }}
        >
          {t('teams.refresh')}
        </button>
      </div>
      {loading && <p role="status">{t('common.pleaseWait')}</p>}
      {error?.key === 'load' && (
        <FormStatus tone="error">{t('teams.loadError')}</FormStatus>
      )}
      {teams && (
        <>
          <form
            className="team-form team-create"
            onSubmit={(event) => void create(event)}
          >
            <label className="field">
              <span>{t('teams.name')}</span>
              <input
                required
                name="name"
                maxLength={60}
                pattern={'.*\\S.*'}
                disabled={busy}
                autoComplete="off"
                placeholder={t('teams.example')}
              />
            </label>
            <button
              type="submit"
              className="button button-primary"
              disabled={busy}
            >
              {pending === 'create'
                ? t('common.pleaseWait')
                : t('teams.create')}
            </button>
            {error?.key === 'create' && (
              <FormStatus tone="error">
                {localizeMessage(error.message)}
              </FormStatus>
            )}
          </form>
          {teams.length === 0 && (
            <p className="teams-empty">{t('teams.empty')}</p>
          )}
          <div className="teams-grid">
            {teams.map((team) => (
              <article key={team.id} className="team-card">
                <div className="team-heading">
                  <h3>{team.name}</h3>
                  <span>
                    {t('teams.count', { count: team.members.length })}
                  </span>
                </div>
                <ul className="team-roster">
                  {team.members.map((member) => (
                    <li key={member.id}>
                      <span className="social-author-avatar" aria-hidden="true">
                        {Array.from(member.displayName)[0]?.toUpperCase()}
                      </span>
                      <strong>{member.displayName}</strong>
                      {member.isAdmin ? (
                        <span className="social-own-badge">
                          {t('teams.admin')}
                        </span>
                      ) : (
                        team.isAdmin && (
                          <button
                            className="team-remove"
                            aria-label={t('teams.removeName', {
                              name: member.displayName,
                            })}
                            disabled={busy}
                            onClick={() => remove(team, member)}
                          >
                            {t('teams.remove')}
                          </button>
                        )
                      )}
                    </li>
                  ))}
                </ul>
                {team.isAdmin && (
                  <>
                    <AddRiderForm
                      teamId={team.id}
                      disabled={busy}
                      onAdd={(name, riderId) =>
                        change(team.id, (token) =>
                          teamsApi.add(token, team.id, name, riderId),
                        )
                      }
                    />
                    {error?.key === team.id && (
                      <FormStatus tone="error">
                        {localizeMessage(error.message)}
                      </FormStatus>
                    )}
                    <button
                      className="team-remove team-delete"
                      type="button"
                      disabled={busy}
                      onClick={() => deleteTeam(team)}
                    >
                      {t('teams.delete')}
                    </button>
                  </>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
