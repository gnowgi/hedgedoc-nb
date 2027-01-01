'use client'
/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { confirmEmail } from '../../../api/auth/email'
import { AccountEmailPage } from '../../../components/account-email/account-email-page'
import { useEmailErrorText } from '../../../components/account-email/use-email-error-text'
import { useEmailLinkToken } from '../../../components/account-email/use-email-link-token'
import { ActionButton } from '../../../components/common/action-button'
import { fetchAndSetUser } from '../../../components/login-page/utils/fetch-and-set-user'
import { useIsLoggedIn } from '../../../hooks/common/use-is-logged-in'
import type { NextPage } from 'next'
import Link from 'next/link'
import React, { useCallback } from 'react'
import { Alert } from 'react-bootstrap'
import { Trans } from 'react-i18next'
import { useAsyncFn } from 'react-use'

/**
 * Page that confirms an email address. It needs a click, because some mail programs open links on their own.
 */
const ConfirmEmailPage: NextPage = () => {
  const token = useEmailLinkToken()
  const isLoggedIn = useIsLoggedIn()

  const [{ loading, error, value: username }, doConfirm] = useAsyncFn(async () => {
    const name = await confirmEmail(token ?? '')
    if (isLoggedIn) {
      await fetchAndSetUser().catch(() => undefined)
    }
    return name
  }, [token, isLoggedIn])
  const errorText = useEmailErrorText(error)
  const onClick = useCallback(() => void doConfirm(), [doConfirm])

  if (username !== undefined) {
    return (
      <AccountEmailPage titleI18nKey='accountEmail.confirm.title'>
        <Alert variant='success' className='mb-0'>
          <Trans i18nKey='accountEmail.confirm.success' values={{ username }} />
        </Alert>
        <Link href={isLoggedIn ? '/explore/my' : '/login'} className='btn btn-primary'>
          <Trans i18nKey='accountEmail.confirm.continue' />
        </Link>
      </AccountEmailPage>
    )
  }

  return (
    <AccountEmailPage titleI18nKey='accountEmail.confirm.title'>
      {token === '' ? (
        <Alert variant='danger' className='mb-0'>
          <Trans i18nKey='accountEmail.error.linkInvalid' />
        </Alert>
      ) : (
        <>
          <span>
            <Trans i18nKey='accountEmail.confirm.info' />
          </span>
          {errorText && (
            <Alert variant='danger' className='small mb-0'>
              {errorText}
            </Alert>
          )}
          <ActionButton variant='primary' loading={loading} disabled={loading || !token} onClick={onClick}>
            <Trans i18nKey='accountEmail.confirm.submit' />
          </ActionButton>
        </>
      )}
    </AccountEmailPage>
  )
}

export default ConfirmEmailPage
