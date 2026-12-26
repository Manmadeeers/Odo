import { useEffect, useState, type FormEvent } from 'react'
import { teamsApi, type Team, type TeamMember } from '../api/teams-api'
import { useAuth } from '../auth/useAuth'
import { useLocale } from '../i18n/useLocale'
import { getErrorMessage } from '../lib/forms'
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
    operation: (token: string) => Promise<Team>,
  ) {
    if (busy) return false
    setPending(key)
    setError(null)
    try {
      const updated = await runAuthenticated(operation)
      setTeams((current) => {
        if (!current) return current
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

  async function submit(event: FormEvent<HTMLFormElement>, team?: Team) {
    event.preventDefault()
    const form = event.currentTarget
    const name = String(new FormData(form).get('name') ?? '').trim()
    if (!name) return
    const saved = await change(team?.id ?? 'create', (token) =>
      team ? teamsApi.add(token, team.id, name) : teamsApi.create(token, name),
    )
    if (saved) form.reset()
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

  function entryForm(team?: Team) {
    const label = t(team ? 'profile.displayName' : 'teams.name')
    const action = t(team ? 'teams.add' : 'teams.create')
    return (
      <form
        className="team-form"
        onSubmit={(event) => void submit(event, team)}
      >
        <label className="field">
          <span>{label}</span>
          <input
            required
            name="name"
            maxLength={team ? 50 : 60}
            pattern={'.*\\S.*'}
            disabled={busy}
            autoComplete="off"
            placeholder={t(team ? 'teams.nameHint' : 'teams.example')}
          />
        </label>
        <button className="button button-primary" disabled={busy} type="submit">
          {pending === (team?.id ?? 'create') ? t('common.pleaseWait') : action}
        </button>
        {error?.key === (team?.id ?? 'create') && (
          <FormStatus tone="error">{localizeMessage(error.message)}</FormStatus>
        )}
      </form>
    )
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
          <div className="team-create">{entryForm()}</div>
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
                <ul>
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
                {team.isAdmin && entryForm(team)}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
