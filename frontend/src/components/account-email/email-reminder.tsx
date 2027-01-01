/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { getEmailStatus } from '../../api/auth/email'
import { useApplicationState } from '../../hooks/common/use-application-state'
import { useFrontendConfig } from '../common/frontend-config-context/use-frontend-config'
import { AuthProviderType } from '@hedgedoc/commons'
import Link from 'next/link'
import React, { useCallback, useState } from 'react'
import { Alert } from 'react-bootstrap'
import { Trans, useTranslation } from 'react-i18next'
import { useAsync } from 'react-use'

const DISMISSED_KEY = 'emailReminderDismissed'

/**
 * Reminds users with a local account to add or confirm their email address, because they can't reset a forgotten
 * password without it. Closing the reminder hides it until the browser is closed.
 */
export const EmailReminder: React.FC = () => {
  useTranslation()
  const mailEnabled = useFrontendConfig().mailEnabled
  const needsEmail = useApplicationState(
    (state) => state.user?.authProvider === AuthProviderType.LOCAL && !state.user.email
  )
  const [dismissed, setDismissed] = useState(
    () => typeof window !== 'undefined' && window.sessionStorage.getItem(DISMISSED_KEY) !== null
  )
  const onClose = useCallback(() => {
    window.sessionStorage.setItem(DISMISSED_KEY, '1')
    setDismissed(true)
  }, [])

  const isActive = mailEnabled && needsEmail && !dismissed
  const { value: status } = useAsync(async () => (isActive ? getEmailStatus() : undefined), [isActive])

  // The address could have been confirmed on another device in the meantime
  if (!isActive || !status || status.email) {
    return null
  }

  return (
    <Alert variant='warning' dismissible={true} onClose={onClose} className='mt-3 mb-0'>
      {status.pendingEmail ? (
        <Trans i18nKey='accountEmail.pending' values={{ email: status.pendingEmail }} />
      ) : (
        <Trans i18nKey='accountEmail.reminder.text' />
      )}{' '}
      <Alert.Link as={Link} href='/profile#email-address'>
        <Trans i18nKey={status.pendingEmail ? 'accountEmail.reminder.change' : 'accountEmail.reminder.add'} />
      </Alert.Link>
    </Alert>
  )
}
