'use client'
/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { requestPasswordReset } from '../../../api/auth/email'
import { AccountEmailPage } from '../../../components/account-email/account-email-page'
import { useEmailErrorText } from '../../../components/account-email/use-email-error-text'
import { ActionButton } from '../../../components/common/action-button'
import { EmailField } from '../../../components/common/fields/email-field'
import { useOnInputChange } from '../../../hooks/common/use-on-input-change'
import type { NextPage } from 'next'
import Link from 'next/link'
import type { FormEvent } from 'react'
import React, { useCallback, useState } from 'react'
import { Alert, Form } from 'react-bootstrap'
import { Trans } from 'react-i18next'
import { useAsyncFn } from 'react-use'

/**
 * Page where users can request an email with a link to reset their password.
 */
const ForgotPasswordPage: NextPage = () => {
  const [email, setEmail] = useState('')
  const onEmailChange = useOnInputChange(setEmail)

  const [{ loading, error, value: sentTo }, doRequest] = useAsyncFn(async () => {
    await requestPasswordReset(email)
    return email
  }, [email])
  const errorText = useEmailErrorText(error)

  const onSubmit = useCallback(
    (event: FormEvent) => {
      event.preventDefault()
      void doRequest()
    },
    [doRequest]
  )

  return (
    <AccountEmailPage titleI18nKey='accountEmail.forgot.title'>
      {sentTo ? (
        <Alert variant='success' className='mb-0'>
          <Trans i18nKey='accountEmail.forgot.sent' values={{ email: sentTo }} />
        </Alert>
      ) : (
        <Form onSubmit={onSubmit} className='d-flex flex-column gap-3'>
          <EmailField onChange={onEmailChange} value={email} infoI18nKey='accountEmail.forgot.info' required={true} />
          {errorText && (
            <Alert variant='danger' className='small mb-0'>
              {errorText}
            </Alert>
          )}
          <ActionButton type='submit' variant='primary' loading={loading} disabled={loading || email.trim() === ''}>
            <Trans i18nKey='accountEmail.forgot.submit' />
          </ActionButton>
        </Form>
      )}
      <Link href='/login'>
        <Trans i18nKey='accountEmail.backToLogin' />
      </Link>
    </AccountEmailPage>
  )
}

export default ForgotPasswordPage
