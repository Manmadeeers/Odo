import type { TerritoryLeaderboardEntry } from '../../api/territories-api'
import { useLocale } from '../../i18n/useLocale'

interface TerritoryLeaderboardProps {
  entries: TerritoryLeaderboardEntry[]
}

export function TerritoryLeaderboard({
  entries,
}: TerritoryLeaderboardProps) {
  const { t } = useLocale()

  return (
    <section
      className="territory-leaderboard"
      aria-labelledby="territory-leaderboard-title"
    >
      <div className="territory-leaderboard-heading">
        <div>
          <p className="eyebrow">{t('territory.leaderboardEyebrow')}</p>
          <h2 id="territory-leaderboard-title">
            {t('territory.leaderboardTitle')}
          </h2>
        </div>
        <span aria-hidden="true">🏁</span>
      </div>

      {entries.length === 0 ? (
        <p className="territory-leaderboard-empty">
          {t('territory.leaderboardEmpty')}
        </p>
      ) : (
        <ol className="territory-leaderboard-list" role="list">
          {entries.map((entry) => (
            <li
              className={`territory-leaderboard-entry${entry.isOwn ? ' is-own' : ''}`}
              key={`${entry.rank}-${entry.ownerName}`}
            >
              <span className="territory-leaderboard-rank">
                {entry.rank}
              </span>
              <span
                className="territory-leaderboard-color"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              <span className="territory-leaderboard-rider">
                <strong>{entry.ownerName}</strong>
                <span>
                  {t('territory.leaderboardZones', {
                    count: entry.zonesCaptured,
                  })}
                </span>
              </span>
              <strong className="territory-leaderboard-area">
                {(entry.areaSquareMeters / 1_000_000).toLocaleString(
                  undefined,
                  { maximumFractionDigits: 2 },
                )}{' '}
                km²
              </strong>
              {entry.isOwn && (
                <span className="territory-leaderboard-you">
                  {t('territory.leaderboardYou')}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
