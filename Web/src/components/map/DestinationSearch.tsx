import { useState, type FormEvent } from 'react'
import { routingApi, type DestinationMatch } from '../../api/routing-api'
import { useAuth } from '../../auth/useAuth'
import { useLocale } from '../../i18n/useLocale'
import { FormStatus } from '../ui/FormStatus'

interface DestinationSearchProps {
  disabled: boolean
  onSelect: (match: DestinationMatch) => void
}

export function DestinationSearch({
  disabled,
  onSelect,
}: DestinationSearchProps) {
  const { runAuthenticated } = useAuth()
  const { locale, t } = useLocale()
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<DestinationMatch[] | null>(null)
  const [isSearching, setIsSearching] = useState(false)
  const [searchFailed, setSearchFailed] = useState(false)
  const canSearch = !disabled && !isSearching && /\p{L}/u.test(query)

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSearch) return

    setIsSearching(true)
    setMatches(null)
    setSearchFailed(false)
    try {
      const results = await runAuthenticated((token) =>
        routingApi.searchDestinations(token, query.trim(), locale),
      )
      setMatches(results)
    } catch {
      setSearchFailed(true)
    } finally {
      setIsSearching(false)
    }
  }

  return (
    <div className="destination-search">
      <form
        className="field"
        role="search"
        aria-label={t('planner.destinationSearch')}
        aria-busy={isSearching}
        onSubmit={(event) => void search(event)}
      >
        <label htmlFor="destination-query">{t('planner.destinationSearch')}</label>
        <div className="destination-search-controls">
          <input
            id="destination-query"
            type="search"
            value={query}
            maxLength={140}
            autoComplete="off"
            placeholder={t('planner.destinationPlaceholder')}
            disabled={disabled || isSearching}
            onChange={(event) => {
              setQuery(event.target.value)
              setMatches(null)
              setSearchFailed(false)
            }}
          />
          <button
            type="submit"
            className="button button-secondary"
            disabled={!canSearch}
          >
            {t(isSearching ? 'planner.destinationSearching' : 'planner.destinationSubmit')}
          </button>
        </div>
      </form>

      {searchFailed && (
        <FormStatus tone="error">{t('planner.destinationError')}</FormStatus>
      )}
      {matches?.length === 0 && (
        <FormStatus tone="info">{t('planner.destinationEmpty')}</FormStatus>
      )}
      {matches && matches.length > 0 && (
        <>
          <ul
            className="destination-results"
            aria-label={t('planner.destinationResults')}
          >
            {matches.map((match) => (
              <li key={`${match.label}-${match.context}-${match.point.lat}-${match.point.lon}`}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setMatches(null)
                    onSelect(match)
                  }}
                >
                  <strong>{match.label}</strong>
                  {match.context && <small>{match.context}</small>}
                </button>
              </li>
            ))}
          </ul>
          <a
            className="destination-attribution"
            href="https://www.openstreetmap.org/copyright"
          >
            {t('planner.destinationAttribution')}
          </a>
        </>
      )}
    </div>
  )
}
