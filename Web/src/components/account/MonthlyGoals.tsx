import { useEffect, useState, type FormEvent } from 'react'
import {
  monthlyGoalsApi,
  type MonthlyProgress,
  type RideMetrics,
} from '../../api/monthly-goals-api'
import { useAuth } from '../../auth/useAuth'
import { useLocale } from '../../i18n/useLocale'
import { FormStatus } from '../ui/FormStatus'

function pace(seconds: number) {
  const rounded = Math.round(seconds)
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`
}

function parseGoal(field: keyof RideMetrics, raw: string) {
  const text = raw.trim()
  if (!text) return null
  if (field === 'paceSecondsPerKm') {
    if (!/^\d{1,3}:[0-5]\d$/.test(text)) return NaN
    const [minutes, seconds] = text.split(':').map(Number)
    return minutes * 60 + seconds || NaN
  }
  if (!/^\d+([.,]\d+)?$/.test(text)) return NaN
  const value = Number(text.replace(',', '.'))
  return value > 0 && value <= (field === 'speedKmh' ? 1000 : 100000)
    ? value
    : NaN
}

export function MonthlyGoals() {
  const { t, locale } = useLocale()
  const { runAuthenticated } = useAuth()
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [data, setData] = useState<MonthlyProgress | null>(null)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    runAuthenticated((token) => monthlyGoalsApi.read(token, month))
      .then((result) => {
        if (active) setData(result)
      })
      .catch(() => {
        if (active) setError('load')
      })
    return () => {
      active = false
    }
  }, [runAuthenticated, month, retry])

  const metrics = [
    {
      field: 'distanceKm',
      label: t('goals.distance'),
      unit: t('goals.km'),
      hint: '250',
    },
    {
      field: 'speedKmh',
      label: t('goals.speed'),
      unit: t('goals.kmh'),
      hint: '24',
    },
    {
      field: 'paceSecondsPerKm',
      label: t('goals.pace'),
      unit: t('goals.paceUnit'),
      hint: '2:30',
    },
  ] as const
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const hasGoals =
    data && Object.values(data.goals).some((value) => value !== null)

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!data || saving) return
    const form = new FormData(event.currentTarget)
    const input = { ...data.goals }
    for (const { field } of metrics) {
      input[field] = parseGoal(field, String(form.get(field) ?? ''))
      if (Number.isNaN(input[field])) {
        setError(field === 'paceSecondsPerKm' ? 'pace' : 'number')
        return
      }
    }
    setError(null)
    setSaving(true)
    try {
      const goals = await runAuthenticated((token) =>
        monthlyGoalsApi.save(token, month, input),
      )
      setData({ ...data, goals })
      setEditing(false)
    } catch {
      setError('save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      className="statistics-panel monthly-goals"
      aria-labelledby="goals-title"
    >
      <div className="goals-header">
        <h3 id="goals-title">{t('goals.title')}</h3>
        <input
          type="month"
          value={month}
          aria-label={t('goals.month')}
          disabled={editing}
          min="1000-01"
          max="9999-12"
          onChange={(event) => {
            if (!event.target.validity.valid || !event.target.value) return
            setData(null)
            setError(null)
            setMonth(event.target.value)
          }}
        />
        {data && !editing && (
          <button
            className="button button-primary"
            onClick={() => setEditing(true)}
          >
            {t(hasGoals ? 'goals.edit' : 'goals.set')}
          </button>
        )}
      </div>
      {error === 'load' ? (
        <div className="goals-actions">
          <FormStatus tone="error">{t('goals.loadError')}</FormStatus>
          <button
            className="button button-secondary"
            onClick={() => {
              setError(null)
              setRetry(retry + 1)
            }}
          >
            {t('account.tryAgain')}
          </button>
        </div>
      ) : !data ? (
        <p role="status">{t('common.pleaseWait')}</p>
      ) : (
        <form onSubmit={save}>
          <div className="goals-grid">
            {metrics.map(({ field, label, unit, hint }) => {
              const actual = data.actual[field]
              const goal = data.goals[field]
              const isPace = field === 'paceSecondsPerKm'
              const format = (value: number) =>
                isPace ? pace(value) : number.format(value)
              const progress =
                goal && actual ? (isPace ? goal / actual : actual / goal) : 0
              return (
                <div className="goal-metric" key={field}>
                  <span>{label}</span>
                  <div className="goal-value">
                    <strong>{actual === null ? '—' : format(actual)}</strong>{' '}
                    {unit}
                  </div>
                  {editing ? (
                    <label className="field">
                      <span>
                        {t('goals.target')} · {unit}
                      </span>
                      <input
                        name={field}
                        inputMode={isPace ? 'text' : 'decimal'}
                        aria-label={`${label} (${unit})`}
                        disabled={saving}
                        placeholder={hint}
                        defaultValue={
                          goal === null
                            ? ''
                            : isPace
                              ? pace(goal)
                              : String(goal)
                        }
                      />
                    </label>
                  ) : goal !== null ? (
                    <>
                      <div className="goal-target">
                        <span>
                          {t('goals.target')} · {format(goal)} {unit}
                        </span>
                        {progress >= 1 && <b>✓ {t('goals.met')}</b>}
                      </div>
                      <progress
                        aria-label={label}
                        value={Math.min(progress, 1)}
                        max="1"
                      />
                    </>
                  ) : (
                    <span>{t('goals.unset')}</span>
                  )}
                </div>
              )
            })}
          </div>
          <p className="goals-note">
            {t(editing ? 'goals.hint' : 'goals.source')}
          </p>
          {error && (
            <FormStatus tone="error">
              {t(
                error === 'save'
                  ? 'goals.saveError'
                  : error === 'pace'
                    ? 'goals.invalidPace'
                    : 'goals.invalidNumber',
              )}
            </FormStatus>
          )}
          {editing && (
            <div className="goals-actions">
              <button
                className="button button-secondary"
                type="button"
                disabled={saving}
                onClick={() => {
                  setEditing(false)
                  setError(null)
                }}
              >
                {t('goals.cancel')}
              </button>
              <button
                className="button button-primary"
                disabled={saving}
                type="submit"
              >
                {t(saving ? 'common.pleaseWait' : 'goals.save')}
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  )
}
