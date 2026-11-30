import type { ButtonHTMLAttributes } from 'react'
import { useLocale } from '../../i18n/useLocale'

interface SubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isSubmitting?: boolean
  submittingLabel?: string
}

export function SubmitButton({
  isSubmitting = false,
  submittingLabel,
  children,
  ...buttonProps
}: SubmitButtonProps) {
  const { t } = useLocale()

  return (
    <button
      {...buttonProps}
      className="button button-primary"
      type="submit"
      disabled={isSubmitting || buttonProps.disabled}
    >
      {isSubmitting ? (submittingLabel ?? t('common.pleaseWait')) : children}
    </button>
  )
}
