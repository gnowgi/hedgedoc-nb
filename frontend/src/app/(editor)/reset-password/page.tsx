'use client'
/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { resetPassword } from '../../../api/auth/email'
import { AccountEmailPage } from '../../../components/account-email/account-email-page'
import { useEmailErrorText } from '../../../components/account-email/use-email-error-text'
import { useEmailLinkToken } from '../../../components/account-email/use-email-link-token'
import { ActionButton } from '../../../components/common/action-button'
import { NewPasswordField } from '../../../components/common/fields/new-password-field'
import { PasswordAgainField } from '../../../components/common/fields/password-again-field'
import { useOnInputChange } from '../../../hooks/common/use-on-input-change'
import { clearUser } from '../../../redux/user/methods'
import { MIN_PASSWORD_LENGTH } from '@hedgedoc/commons'
import type { NextPage } from 'next'
import Link from 'next/link'
import type { FormEvent } from 'react'
import React, { useCallback, useState } from 'react'
import { Alert, Form } from 'react-bootstrap'
import { Trans } from 'react-i18next'
import { useAsyncFn } from 'react-use'

/**
 * Page where users choose a new password after they opened the link from the password reset email.
 */
const ResetPasswordPage: NextPage = () => {
  const token = useEmailLinkToken()
  const [password, setPassword] = useState('')
  const [passwordAgain, setPasswordAgain] = useState('')
  const onPasswordChange = useOnInputChange(setPassword)
  const onPasswordAgainChange = useOnInputChange(setPasswordAgain)

  const [{ loading, error, value: username }, doReset] = useAsyncFn(async () => {
    const name = await resetPassword(token ?? '', password)
    // The server ends all sessions of the user
    clearUser()
    return name
  }, [token, password])
  const errorText = useEmailErrorText(error)

  const onSubmit = useCallback(
    (event: FormEvent) => {
      event.preventDefault()
      void doReset()
    },
    [doReset]
  )

  if (username !== undefined) {
    return (
      <AccountEmailPage titleI18nKey='accountEmail.reset.title'>
        <Alert variant='success' className='mb-0'>
          <Trans i18nKey='accountEmail.reset.success' values={{ username }} />
        </Alert>
        <Link href='/login' className='btn btn-primary'>
          <Trans i18nKey='login.signIn' />
        </Link>
      </AccountEmailPage>
    )
  }

  return (
    <AccountEmailPage titleI18nKey='accountEmail.reset.title'>
      {token === '' ? (
        <Alert variant='danger' className='mb-0'>
          <Trans i18nKey='accountEmail.error.linkInvalid' />
        </Alert>
      ) : (
        <Form onSubmit={onSubmit} className='d-flex flex-column gap-3'>
          <NewPasswordField onChange={onPasswordChange} value={password} />
          <PasswordAgainField password={password} onChange={onPasswordAgainChange} value={passwordAgain} />
          {errorText && (
            <Alert variant='danger' className='small mb-0'>
              {errorText}
            </Alert>
          )}
          <ActionButton
            type='submit'
            variant='primary'
            loading={loading}
            disabled={loading || !token || password.length < MIN_PASSWORD_LENGTH || password !== passwordAgain}>
            <Trans i18nKey='common.save' />
          </ActionButton>
        </Form>
      )}
      <Link href='/forgot-password'>
        <Trans i18nKey='accountEmail.reset.newLink' />
      </Link>
    </AccountEmailPage>
  )
}

export default ResetPasswordPage
