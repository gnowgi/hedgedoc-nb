/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { z } from 'zod'
import { MIN_PASSWORD_LENGTH } from '../../constants/index.js'

export const EmailAddressSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email()
  .describe('An email address')

const EmailTokenSchema = z
  .string()
  .min(1)
  .max(128)
  .describe('The secret from the link that was sent by email')

export const UpdateEmailSchema = z
  .object({
    email: EmailAddressSchema,
    password: z.string().describe('The current password of the user'),
  })
  .describe('DTO to set the email address of a local user account')

export const ConfirmEmailSchema = z
  .object({ token: EmailTokenSchema })
  .describe('DTO to confirm an email address')

export const RequestPasswordResetSchema = z
  .object({ email: EmailAddressSchema })
  .describe('DTO to request an email with password reset links')

export const ResetPasswordSchema = z
  .object({
    token: EmailTokenSchema,
    newPassword: z.string().min(MIN_PASSWORD_LENGTH).describe('The new password'),
  })
  .describe('DTO to set a new password using a password reset link')

export const EmailStatusSchema = z
  .object({
    email: z.string().nullable().describe('The confirmed email address of the user'),
    pendingEmail: z
      .string()
      .nullable()
      .describe('An email address that still has to be confirmed by the user'),
  })
  .describe('The state of the email address of a local user account')

export const AccountNameSchema = z
  .object({ username: z.string().describe('The username of the account') })
  .describe('Tells which account an email link belonged to')

export type UpdateEmailInterface = z.infer<typeof UpdateEmailSchema>
export type ConfirmEmailInterface = z.infer<typeof ConfirmEmailSchema>
export type RequestPasswordResetInterface = z.infer<typeof RequestPasswordResetSchema>
export type ResetPasswordInterface = z.infer<typeof ResetPasswordSchema>
export type EmailStatusInterface = z.infer<typeof EmailStatusSchema>
export type AccountNameInterface = z.infer<typeof AccountNameSchema>
