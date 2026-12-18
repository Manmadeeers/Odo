import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  territoriesApi,
  type TerritoryMapData,
} from '../api/territories-api'
import { useAuth } from '../auth/useAuth'
import { AppHeader } from '../components/app/AppHeader'
import { TerritoryMap } from '../components/map/TerritoryMap'
import { TerritoryLeaderboard } from '../components/territory/TerritoryLeaderboard'
import { FormStatus } from '../components/ui/FormStatus'
import { useLocale } from '../i18n/useLocale'
import { getErrorMessage } from '../lib/forms'

export function TerritoryPage() {
  const { runAuthenticated } = useAuth()
  const { t, localizeMessage } = useLocale()
  const [data, setData] = useState<TerritoryMapData | null>(null)
  const [showMineOnly, setShowMineOnly] = useState(false)
  const [selectedColor, setSelectedColor] = useState('#23653d')
  const [isLoading, setIsLoading] = useState(true)
  const [isSavingColor, setIsSavingColor] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  const loadTerritories = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const map = await runAuthenticated(territoriesApi.map)
      setData(map)
      setSelectedColor(map.myColor)
    } catch (loadError: unknown) {
      setError(localizeMessage(getErrorMessage(loadError)))
    } finally {
      setIsLoading(false)
    }
  }, [localizeMessage, runAuthenticated])

  useEffect(() => {
    const timeout = window.setTimeout(() => void loadTerritories(), 0)
    return () => window.clearTimeout(timeout)
  }, [loadTerritories])

  const visibleTerritories = useMemo(
    () =>
      data?.territories.filter(
        (territory) => !showMineOnly || territory.isOwn,
      ) ?? [],
    [data?.territories, showMineOnly],
  )

  async function saveColor() {
    if (!data || selectedColor === data.myColor) return
    setIsSavingColor(true)
    setError(null)
    setStatus(null)
    try {
      const result = await runAuthenticated((accessToken) =>
        territoriesApi.updateColor(accessToken, selectedColor),
      )
      setData({
        ...data,
        myColor: result.color,
        territories: data.territories.map((territory) =>
          territory.isOwn ? { ...territory, color: result.color } : territory,
        ),
        leaderboard: data.leaderboard.map((entry) =>
          entry.isOwn ? { ...entry, color: result.color } : entry,
        ),
      })
      setStatus(t('territory.colorSaved'))
    } catch (saveError: unknown) {
      setError(localizeMessage(getErrorMessage(saveError)))
    } finally {
      setIsSavingColor(false)
    }
  }

  const ownCount = data?.territories.filter((territory) => territory.isOwn).length ?? 0

  return (
    <main className="territory-page">
      <AppHeader />
      <div className="territory-layout">
        <aside className="territory-sidebar">
          <p className="eyebrow">{t('territory.eyebrow')}</p>
          <h1>{t('territory.title')}</h1>
          <p>{t('territory.description')}</p>

          {error && <FormStatus tone="error">{error}</FormStatus>}
          {status && <FormStatus tone="success">{status}</FormStatus>}

          <section className="territory-control-card">
            <div>
              <span>{t('territory.yourColor')}</span>
              <strong>{selectedColor.toUpperCase()}</strong>
            </div>
            <input
              aria-label={t('territory.chooseColor')}
              type="color"
              value={selectedColor}
              onChange={(event) => setSelectedColor(event.target.value)}
            />
            <button
              className="button button-secondary"
              type="button"
              disabled={
                isSavingColor || !data || selectedColor === data.myColor
              }
              onClick={() => void saveColor()}
            >
              {isSavingColor
                ? t('territory.savingColor')
                : t('territory.saveColor')}
            </button>
          </section>

          <section className="territory-summary-card">
            <div className="territory-summary-value">
              <strong>{ownCount}</strong>
              <span>{t('territory.zonesCaptured')}</span>
            </div>
            <div className="territory-summary-value">
              <strong>
                {((data?.myAreaSquareMeters ?? 0) / 1_000_000).toLocaleString(
                  undefined,
                  { maximumFractionDigits: 2 },
                )}{' '}
                km²
              </strong>
              <span>{t('territory.areaCaptured')}</span>
            </div>
          </section>

          {data && <TerritoryLeaderboard entries={data.leaderboard} />}

          <label className="territory-filter">
            <input
              type="checkbox"
              checked={showMineOnly}
              onChange={(event) => setShowMineOnly(event.target.checked)}
            />
            <span>{t('territory.mineOnly')}</span>
          </label>
          <p className="territory-hint">{t('territory.mobileHint')}</p>
        </aside>

        <section className="territory-map-panel" aria-label={t('territory.mapLabel')}>
          {isLoading ? (
            <div className="territory-map-state" role="status">
              <span className="spinner" aria-hidden="true" />
              {t('territory.loading')}
            </div>
          ) : visibleTerritories.length === 0 ? (
            <div className="territory-map-state">
              <h2>{t('territory.emptyTitle')}</h2>
              <p>{t('territory.emptyDescription')}</p>
            </div>
          ) : (
            <TerritoryMap territories={visibleTerritories} />
          )}
        </section>
      </div>
    </main>
  )
}
