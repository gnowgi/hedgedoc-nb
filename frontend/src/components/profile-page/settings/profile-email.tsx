/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { getEmailStatus, resendEmailConfirmation, updateEmail } from '../../../api/auth/email'
import { useOnInputChange } from '../../../hooks/common/use-on-input-change'
import { useEmailErrorText } from '../../account-email/use-email-error-text'
import { ActionButton } from '../../common/action-button'
import { AsyncLoadingBoundary } from '../../common/async-loading-boundary/async-loading-boundary'
import { CurrentPasswordField } from '../../common/fields/current-password-field'
import { EmailField } from '../../common/fields/email-field'
import type { FormEvent } from 'react'
import React, { useCallback, useRef, useState } from 'react'
import { Alert, Button, Card, Form } from 'react-bootstrap'
import { Trans, useTranslation } from 'react-i18next'
import { useAsyncFn, useAsyncRetry } from 'react-use'

/**
 * Profile page section for adding or changing the email address when using internal login.
 */
export const ProfileEmail: React.FC = () => {
  useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const onEmailChange = useOnInputChange(setEmail)
  const onPasswordChange = useOnInputChange(setPassword)
  const formRef = useRef<HTMLFormElement>(null)

  const { value: status, loading: statusLoading, error: statusError, retry } = useAsyncRetry(getEmailStatus, [])

  const [{ loading, error }, doUpdate] = useAsyncFn(async () => {
    try {
      await updateEmail(email, password)
      setEmail('')
    } finally {
      formRef.current?.reset()
      setPassword('')
      retry()
    }
  }, [email, password, retry])
  const [{ loading: resending, error: resendError, value: resent }, doResend] = useAsyncFn(async () => {
    await resendEmailConfirmation()
    return true
  }, [])
  const errorText = useEmailErrorText(error ?? resendError)

  const onSubmit = useCallback(
    (event: FormEvent) => {
      event.preventDefault()
      void doUpdate()
    },
    [doUpdate]
  )
  const onResend = useCallback(() => void doResend(), [doResend])

  return (
    <Card className='mb-4' id='email-address'>
      <Card.Body>
        <Card.Title>
          <Trans i18nKey='accountEmail.profile.title' />
        </Card.Title>
        <AsyncLoadingBoundary loading={statusLoading && !status} error={statusError} componentName='email'>
          <p>
            {status?.email ? (
              <Trans i18nKey='accountEmail.profile.current' values={{ email: status.email }} />
            ) : (
              <Trans i18nKey='accountEmail.profile.none' />
            )}
          </p>
          {status?.pendingEmail && (
            <Alert variant='info'>
              <Trans i18nKey='accountEmail.pending' values={{ email: status.pendingEmail }} />{' '}
              {resent ? (
                <strong>
                  <Trans i18nKey='accountEmail.profile.resent' />
                </strong>
              ) : (
                <Button variant='link' className='p-0 align-baseline' onClick={onResend} disabled={resending}>
                  <Trans i18nKey='accountEmail.profile.resend' />
                </Button>
              )}
            </Alert>
          )}
          <Form onSubmit={onSubmit} className='d-flex flex-column gap-3' ref={formRef}>
            <EmailField
              onChange={onEmailChange}
              value={email}
              labelI18nKey='accountEmail.profile.new'
              infoI18nKey='accountEmail.profile.info'
              required={true}
            />
            <CurrentPasswordField
              onChange={onPasswordChange}
              value={password}
              labelI18nKey='accountEmail.profile.password'
            />
            {errorText && (
              <Alert variant='danger' className='small mb-0'>
                {errorText}
              </Alert>
            )}
            <ActionButton
              type='submit'
              variant='primary'
              className='align-self-start'
              loading={loading}
              disabled={loading || email.trim() === '' || password === ''}>
              <Trans i18nKey='accountEmail.profile.submit' />
            </ActionButton>
          </Form>
        </AsyncLoadingBoundary>
      </Card.Body>
    </Card>
  )
}
