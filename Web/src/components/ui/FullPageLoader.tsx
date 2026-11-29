import { useLocale } from '../../i18n/useLocale'

export function FullPageLoader() {
  const { t } = useLocale()

  return (
    <main className="page-loader" aria-live="polite" aria-busy="true">
      <span className="spinner" aria-hidden="true" />
      <span>{t('loader.preparing')}</span>
    </main>
  )
}
