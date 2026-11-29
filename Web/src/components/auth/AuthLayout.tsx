import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useLocale } from '../../i18n/useLocale'
import { LanguageToggle } from '../ui/LanguageToggle'
import { ThemeToggle } from '../ui/ThemeToggle'

interface AuthLayoutProps {
  eyebrow?: string
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
  footer,
}: AuthLayoutProps) {
  const { t } = useLocale()

  return (
    <main className="auth-layout">
      <div className="auth-preferences">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <section className="auth-story" aria-label={t('common.aboutOdo')}>
        <Link className="brand" to="/" aria-label={t('common.odoHome')}>
          <span className="brand-mark" aria-hidden="true">
            O
          </span>
          <span>Odo</span>
        </Link>
        <div className="story-copy">
          <p className="story-kicker">{t('common.storyKicker')}</p>
          <h2>{t('common.storyTitle')}</h2>
          <p>{t('common.storyDescription')}</p>
        </div>
        <div className="road-line" aria-hidden="true" />
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1>{title}</h1>
          <p className="auth-description">{description}</p>
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </section>
    </main>
  )
}
