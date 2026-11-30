import type { Locale } from '../i18n/translations'

export function formatDistance(distanceMeters: number, locale: Locale) {
  const distance = new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en', {
    maximumFractionDigits: 1,
  }).format(distanceMeters / 1000)
  return `${distance} ${locale === 'ru' ? 'км' : 'km'}`
}

export function formatDuration(totalSeconds: number, locale: Locale) {
  const totalMinutes = Math.max(1, Math.round(totalSeconds / 60))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  const hourUnit = locale === 'ru' ? 'ч' : 'hr'
  const minuteUnit = locale === 'ru' ? 'мин' : 'min'

  if (!hours) return `${minutes} ${minuteUnit}`
  if (!minutes) return `${hours} ${hourUnit}`
  return `${hours} ${hourUnit} ${minutes} ${minuteUnit}`
}
