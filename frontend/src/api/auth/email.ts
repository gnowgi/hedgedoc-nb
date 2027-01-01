/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { GetApiRequestBuilder } from '../common/api-request-builder/get-api-request-builder'
import { PostApiRequestBuilder } from '../common/api-request-builder/post-api-request-builder'
import { PutApiRequestBuilder } from '../common/api-request-builder/put-api-request-builder'
import type {
  AccountNameInterface,
  ConfirmEmailInterface,
  EmailStatusInterface,
  RequestPasswordResetInterface,
  ResetPasswordInterface,
  UpdateEmailInterface
} from '@hedgedoc/commons'

/**
 * Retrieves the confirmed email address of the current user and the one that is waiting for a confirmation.
 */
export const getEmailStatus = async (): Promise<EmailStatusInterface> => {
  const response = await new GetApiRequestBuilder<EmailStatusInterface>('auth/local/email').sendRequest()
  return response.asParsedJsonObject()
}

/**
 * Requests a confirmation link for a new email address of the current user.
 *
 * @param email The new email address
 * @param password The current password of the user
 */
export const updateEmail = async (email: string, password: string): Promise<void> => {
  await new PutApiRequestBuilder<void, UpdateEmailInterface>('auth/local/email')
    .withJsonBody({ email, password })
    .sendRequest()
}

/**
 * Requests another confirmation link for the address that is waiting for a confirmation.
 */
export const resendEmailConfirmation = async (): Promise<void> => {
  await new PostApiRequestBuilder<void, void>('auth/local/email/resend').sendRequest()
}

/**
 * Confirms an email address.
 *
 * @param token The secret from the link in the email
 * @return The username of the account the address belongs to
 */
export const confirmEmail = async (token: string): Promise<string> => {
  const response = await new PostApiRequestBuilder<AccountNameInterface, ConfirmEmailInterface>(
    'auth/local/email/confirm'
  )
    .withJsonBody({ token })
    .sendRequest()
  return (await response.asParsedJsonObject()).username
}

/**
 * Requests an email with a link to reset the password. The server doesn't tell if the address is known.
 *
 * @param email The email address of the account
 */
export const requestPasswordReset = async (email: string): Promise<void> => {
  await new PostApiRequestBuilder<void, RequestPasswordResetInterface>('auth/local/password-reset')
    .withJsonBody({ email })
    .sendRequest()
}

/**
 * Sets a new password.
 *
 * @param token The secret from the link in the email
 * @param newPassword The new password
 * @return The username of the account
 */
export const resetPassword = async (token: string, newPassword: string): Promise<string> => {
  const response = await new PostApiRequestBuilder<AccountNameInterface, ResetPasswordInterface>(
    'auth/local/password-reset/confirm'
  )
    .withJsonBody({ token, newPassword })
    .sendRequest()
  return (await response.asParsedJsonObject()).username
}
