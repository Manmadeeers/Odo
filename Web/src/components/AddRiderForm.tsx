import { useEffect, useId, useState, type FormEvent } from 'react'
import { teamsApi, type RiderSuggestion } from '../api/teams-api'
import { useAuth } from '../auth/useAuth'
import { useLocale } from '../i18n/useLocale'

interface Props {
  teamId: string
  disabled: boolean
  onAdd: (name: string, riderId?: string) => Promise<boolean>
}

export function AddRiderForm({ teamId, disabled, onAdd }: Props) {
  const { t } = useLocale()
  const { runAuthenticated } = useAuth()
  const listId = useId()
  const [name, setName] = useState('')
  const [selected, setSelected] = useState<RiderSuggestion | null>(null)
  const [open, setOpen] = useState(false)
  const [above, setAbove] = useState(false)
  const [active, setActive] = useState(-1)
  const [results, setResults] = useState<RiderSuggestion[] | null>(null)
  const [failed, setFailed] = useState(false)
  const query = name.trim()
  const searching = open && !disabled && !selected && query.length >= 2

  useEffect(() => {
    if (!searching) return
    const controller = new AbortController()
    const { signal } = controller
    const timer = window.setTimeout(async () => {
      try {
        const riders = await runAuthenticated((token) =>
          teamsApi.candidates(token, teamId, query, signal),
        )
        if (!signal.aborted) setResults(riders)
      } catch {
        if (!signal.aborted) setFailed(true)
      }
    }, 250)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query, runAuthenticated, searching, teamId])

  function showSuggestions(input: HTMLInputElement) {
    const { top, bottom } = input.getBoundingClientRect()
    const below = window.innerHeight - bottom
    setAbove(below < 250 && top > below)
    setOpen(true)
  }

  function close() {
    setOpen(false)
    setActive(-1)
    setResults(null)
    setFailed(false)
  }

  function choose(rider: RiderSuggestion) {
    setName(rider.displayName)
    setSelected(rider)
    close()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!query || disabled) return
    close()
    if (await onAdd(query, selected?.id)) {
      setName('')
      setSelected(null)
    }
  }

  return (
    <form className="team-form" onSubmit={(event) => void submit(event)}>
      <div className={above ? 'field rider-search above' : 'field rider-search'}>
        <label htmlFor={listId + '-input'}>{t('profile.displayName')}</label>
        <input
          id={listId + '-input'}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={searching && !!results?.length}
          aria-controls={searching && results?.length ? listId : undefined}
          aria-activedescendant={
            active >= 0 ? listId + '-' + active : undefined
          }
          autoComplete="off"
          maxLength={50}
          disabled={disabled}
          value={name}
          placeholder={t('teams.nameHint')}
          onChange={(event) => {
            setName(event.target.value)
            setSelected(null)
            setResults(null)
            setFailed(false)
            setActive(-1)
            showSuggestions(event.currentTarget)
          }}
          onFocus={(event) => showSuggestions(event.currentTarget)}
          onBlur={close}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              close()
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              showSuggestions(event.currentTarget)
              if (results?.length) {
                const last = results.length - 1
                const next =
                  event.key === 'ArrowDown'
                    ? Math.min(last, active + 1)
                    : active <= 0
                      ? last
                      : active - 1
                setActive(next)
                document
                  .getElementById(listId + '-' + next)
                  ?.scrollIntoView({ block: 'nearest' })
              }
            } else if (event.key === 'Enter' && results?.[active]) {
              event.preventDefault()
              choose(results[active])
            }
          }}
        />
        {searching &&
          (results?.length ? (
            <ul
              className="rider-options"
              id={listId}
              role="listbox"
              aria-label={t('teams.matches')}
            >
              {results.map((rider, index) => (
                <li
                  key={rider.id}
                  id={listId + '-' + index}
                  role="option"
                  aria-selected={index === active}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => choose(rider)}
                >
                  {rider.displayName}
                  {results.some(
                    (other) =>
                      other.id !== rider.id &&
                      other.displayName === rider.displayName,
                  ) && <small> · #{rider.id.slice(0, 8)}</small>}
                </li>
              ))}
            </ul>
          ) : (
            <span className="rider-options" role="status">
              {t(
                failed
                  ? 'teams.searchFailed'
                  : results
                    ? 'teams.noMatches'
                    : 'teams.searching',
              )}
            </span>
          ))}
      </div>
      <button
        className="button button-primary"
        type="submit"
        disabled={disabled || !query}
      >
        {t('teams.add')}
      </button>
    </form>
  )
}
