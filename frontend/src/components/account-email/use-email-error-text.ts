/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { RateLimitError } from '../../api/common/api-error'
import { ErrorToI18nKeyMapper } from '../../api/common/error-to-i18n-key-mapper'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Translates an error of the email and password reset requests.
 *
 * @param error The error, if there is any
 * @return The translated text or undefined if there is no error
 */
export const useEmailErrorText = (error: Error | undefined): string | undefined => {
  const { t } = useTranslation()
  return useMemo(() => {
    if (!error) {
      return undefined
    }
    if (error instanceof RateLimitError) {
      return t('errors.rateLimitExceeded.description', { resetIn: error.getResetIn() })
    }
    return t(
      new ErrorToI18nKeyMapper(error, 'accountEmail.error')
        .withBackendErrorName('InvalidCredentialsError', 'wrongPassword')
        .withBackendErrorName('TokenNotValidError', 'linkInvalid')
        .withBackendErrorName('TooManyTokensError', 'tooManyEmails')
        .withBackendErrorName('MailDeliveryError', 'notSent')
        .withBackendErrorName('PasswordTooWeakError', 'login.register.error.passwordTooWeak', true)
        .orFallbackI18nKey('other')
    )
  }, [error, t])
}
