/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * A secret that was sent to an email address inside a link.
 * Only a hash of the secret is stored, so that nobody can use the links by reading the database.
 */
export interface EmailToken {
  /** SHA-256 hash of the secret (primary key) */
  [FieldNameEmailToken.hash]: string

  /** The id of the user the link was created for */
  [FieldNameEmailToken.userId]: number

  /** What the link can be used for */
  [FieldNameEmailToken.purpose]: EmailTokenPurpose

  /** The email address the link was sent to */
  [FieldNameEmailToken.email]: string

  /** Timestamp when the link was created */
  [FieldNameEmailToken.createdAt]: string

  /** Timestamp when the link stops working */
  [FieldNameEmailToken.expiresAt]: string

  /** Timestamp when the link was used or replaced, null if it can still be used */
  [FieldNameEmailToken.usedAt]: string | null
}

export enum EmailTokenPurpose {
  CONFIRM_EMAIL = 'confirm_email',
  RESET_PASSWORD = 'reset_password',
}

export enum FieldNameEmailToken {
  hash = 'hash',
  userId = 'user_id',
  purpose = 'purpose',
  email = 'email',
  createdAt = 'created_at',
  expiresAt = 'expires_at',
  usedAt = 'used_at',
}

export const TableEmailToken = 'email_token'
