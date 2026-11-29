import { useState, type InputHTMLAttributes } from 'react'
import { useLocale } from '../../i18n/useLocale'

interface PasswordFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
> {
  label: string
  hint?: string
}

export function PasswordField({
  label,
  hint,
  id,
  name,
  ...inputProps
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false)
  const { t } = useLocale()
  const inputId = id ?? name
  const hintId = hint && inputId ? `${inputId}-hint` : undefined

  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      <div className="password-input">
        <input
          {...inputProps}
          id={inputId}
          name={name}
          type={isVisible ? 'text' : 'password'}
          aria-describedby={hintId}
        />
        <button
          type="button"
          className="visibility-toggle"
          disabled={inputProps.disabled}
          aria-label={`${t(isVisible ? 'common.hide' : 'common.show')} ${label.toLowerCase()}`}
          onClick={() => setIsVisible((visible) => !visible)}
        >
          {t(isVisible ? 'common.hide' : 'common.show')}
        </button>
      </div>
      {hint && (
        <span className="field-hint" id={hintId}>
          {hint}
        </span>
      )}
    </div>
  )
}
