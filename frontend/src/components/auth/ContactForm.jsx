import { useTranslation } from 'react-i18next'
import { Field, PhoneInput, PillGroup, TextInput } from '../sb'

/**
 * Phone | Email tabs and the matching field. Controlled.
 * `error` is shown under the field (already translated).
 */
export default function ContactForm({ method, onMethod, phone, onPhone, email, onEmail, error, methodLabel }) {
  const { t } = useTranslation()
  const panelId = 'contact-panel'
  return (
    <div className="flex flex-col gap-5">
      <PillGroup
        kind="tabs"
        label={methodLabel}
        controls={panelId}
        value={method}
        onChange={onMethod}
        className="flex w-full [&>button]:flex-1"
        options={[
          { value: 'phone', label: t('auth.phone') },
          { value: 'email', label: t('auth.email') },
        ]}
      />
      <div id={panelId} role="tabpanel">
        {method === 'phone' ? (
          <Field label={t('auth.mobile')} hint={t('auth.codeHelp')} error={error}>
            {(id, describedBy) => (
              <PhoneInput
                id={id}
                aria-describedby={describedBy}
                value={phone}
                onChange={onPhone}
                placeholder="98765 43210"
                invalid={!!error}
              />
            )}
          </Field>
        ) : (
          <Field label={t('auth.emailLabel')} hint={t('auth.codeHelpEmail')} error={error}>
            {(id, describedBy) => (
              <TextInput
                id={id}
                type="email"
                autoComplete="email"
                inputMode="email"
                aria-describedby={describedBy}
                value={email}
                onChange={(e) => onEmail(e.target.value)}
                placeholder={t('auth.emailPh')}
                invalid={!!error}
              />
            )}
          </Field>
        )}
      </div>
    </div>
  )
}
