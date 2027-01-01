/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { AuthProviderType } from '@hedgedoc/commons';
import {
  EmailToken,
  EmailTokenPurpose,
  FieldNameEmailToken,
  FieldNameIdentity,
  FieldNameSession,
  FieldNameUser,
  TableEmailToken,
  TableIdentity,
  TableSession,
  TableUser,
  TypeUpdateUser,
} from '@hedgedoc/database';
import { Inject, Injectable } from '@nestjs/common';
import { Knex } from 'knex';
import { InjectConnection } from 'nest-knexjs';
import { createHash, randomBytes } from 'node:crypto';

import appConfiguration, { AppConfig } from '../../config/app.config';
import { AccountNameDto } from '../../dtos/account-name.dto';
import { EmailStatusDto } from '../../dtos/email-status.dto';
import {
  ClientError,
  FeatureDisabledError,
  NoLocalIdentityError,
  TokenNotValidError,
  TooManyTokensError,
} from '../../errors/errors';
import { ConsoleLoggerService } from '../../logger/console-logger.service';
import { MailService } from '../../mail/mail.service';
import { dateTimeToDB, getCurrentDateTime } from '../../utils/datetime';
import { LocalService } from './local.service';

const CONFIRM_LIFETIME = { days: 3 };
const RESET_LIFETIME = { hours: 1 };
const MAX_LINKS_PER_USER_AND_HOUR = 5;
const MAX_LINKS_PER_ADDRESS_AND_HOUR = 10;

/**
 * Lets users with a local account confirm their email address and reset a forgotten password with it.
 *
 * The email address is stored for the user only after they opened the link that was sent to it. Therefore, every
 * email address of a user with a local account is a confirmed one.
 */
@Injectable()
export class AccountEmailService {
  constructor(
    private readonly logger: ConsoleLoggerService,
    private readonly localService: LocalService,
    private readonly mailService: MailService,

    @InjectConnection()
    private readonly knex: Knex,

    @Inject(appConfiguration.KEY)
    private readonly appConfig: AppConfig,
  ) {
    this.logger.setContext(AccountEmailService.name);
  }

  /**
   * Looks up the confirmed email address of a user and the one that is still waiting for a confirmation
   *
   * @param userId The id of the user
   * @returns The email addresses
   */
  async getStatus(userId: number): Promise<EmailStatusDto> {
    const user = await this.knex(TableUser)
      .select(FieldNameUser.email)
      .where(FieldNameUser.id, userId)
      .first();
    const pending = await this.usableTokens(EmailTokenPurpose.CONFIRM_EMAIL)
      .select(FieldNameEmailToken.email)
      .andWhere(FieldNameEmailToken.userId, userId)
      .orderBy(FieldNameEmailToken.createdAt, 'desc')
      .first();
    return EmailStatusDto.create({
      email: user?.[FieldNameUser.email] ?? null,
      pendingEmail: pending?.[FieldNameEmailToken.email] ?? null,
    });
  }

  /**
   * Sends a confirmation link to the given email address. The address is stored when the user opens the link.
   *
   * @param userId The id of the user who wants to use the address
   * @param email The email address
   * @throws TooManyTokensError if too many emails have been sent within the last hour
   * @throws MailDeliveryError if the email could not be sent
   */
  async sendConfirmation(userId: number, email: string): Promise<void> {
    this.ensureMailIsEnabled();
    const username = await this.getLocalUsername(userId);
    await this.ensureLimitIsNotReached(email, userId);
    await this.invalidateTokens(userId, EmailTokenPurpose.CONFIRM_EMAIL);
    const secret = await this.createToken(
      userId,
      email,
      EmailTokenPurpose.CONFIRM_EMAIL,
      CONFIRM_LIFETIME,
    );
    await this.mailService.sendMail(
      email,
      'Confirm your email address for nodeBook',
      [
        'Hello,',
        `this email address was entered for the nodeBook account "${username}".`,
        'Please open this link to confirm that it is yours:',
        this.buildLink('confirm-email', secret),
        'The link works for 3 days. After that, you can ask for a new one on your profile page.',
        'If this is not your account, you can ignore this email.',
      ].join('\n\n'),
    );
  }

  /**
   * Sends another link to the address that is waiting for a confirmation
   *
   * @param userId The id of the user
   * @throws ClientError if no address is waiting for a confirmation
   */
  async resendConfirmation(userId: number): Promise<void> {
    const { pendingEmail } = await this.getStatus(userId);
    if (pendingEmail === null) {
      throw new ClientError('There is no email address to confirm');
    }
    await this.sendConfirmation(userId, pendingEmail);
  }

  /**
   * Stores the email address that belongs to a confirmation link
   *
   * @param secret The secret from the link
   * @returns The name of the account the address now belongs to
   * @throws TokenNotValidError if the link is unknown, expired or already used
   */
  async confirmEmail(secret: string): Promise<AccountNameDto> {
    const [username, oldEmail, newEmail] = await this.knex.transaction(async (transaction) => {
      const token = await this.useToken(secret, EmailTokenPurpose.CONFIRM_EMAIL, transaction);
      const userId = token[FieldNameEmailToken.userId];
      const user = await transaction(TableUser).select().where(FieldNameUser.id, userId).first();
      await transaction(TableUser)
        .update({ [FieldNameUser.email]: token[FieldNameEmailToken.email] } as TypeUpdateUser)
        .where(FieldNameUser.id, userId);
      // Links that were sent to the previous address must not open the account anymore
      await this.invalidateTokens(userId, EmailTokenPurpose.RESET_PASSWORD, transaction);
      return [
        user?.[FieldNameUser.username] ?? '',
        user?.[FieldNameUser.email] ?? null,
        token[FieldNameEmailToken.email],
      ] as const;
    });
    if (oldEmail !== null && oldEmail !== newEmail) {
      this.mailService
        .sendMail(
          oldEmail,
          'The email address of your nodeBook account was changed',
          [
            'Hello,',
            `the nodeBook account "${username}" now uses a different email address. This address can no longer be used to reset its password.`,
            'If you did not change this, please log in and change your password.',
          ].join('\n\n'),
        )
        .catch((error: Error) => this.logger.error(error.message, undefined, 'confirmEmail'));
    }
    return AccountNameDto.create({ username });
  }

  /**
   * Sends an email with a password reset link for every local account that uses the given address.
   * Nothing is sent if there is no such account. Callers must not tell the requester about that.
   *
   * @param email The email address
   */
  async sendPasswordReset(email: string): Promise<void> {
    this.ensureMailIsEnabled();
    const users = await this.knex(TableUser)
      .join(
        TableIdentity,
        `${TableUser}.${FieldNameUser.id}`,
        `${TableIdentity}.${FieldNameIdentity.userId}`,
      )
      .select<{ id: number; username: string }[]>(
        `${TableUser}.${FieldNameUser.id} as id`,
        `${TableUser}.${FieldNameUser.username} as username`,
      )
      .where(`${TableUser}.${FieldNameUser.email}`, email)
      .andWhere(`${TableIdentity}.${FieldNameIdentity.providerType}`, AuthProviderType.LOCAL)
      .orderBy(`${TableUser}.${FieldNameUser.id}`)
      .limit(MAX_LINKS_PER_ADDRESS_AND_HOUR);
    if (users.length === 0) {
      return;
    }
    await this.ensureLimitIsNotReached(email);
    const links: string[] = [];
    for (const { id, username } of users) {
      const secret = await this.createToken(
        id,
        email,
        EmailTokenPurpose.RESET_PASSWORD,
        RESET_LIFETIME,
      );
      links.push(`Username: ${username}\n${this.buildLink('reset-password', secret)}`);
    }
    await this.mailService.sendMail(
      email,
      'Reset your nodeBook password',
      [
        'Hello,',
        'someone asked to reset the nodeBook password for this email address. Open the link to choose a new password:',
        ...links,
        'The link works once and for one hour.',
        'If you did not ask for this, you can ignore this email. Your password stays the same.',
      ].join('\n\n'),
    );
  }

  /**
   * Sets a new password using a password reset link and logs the user out everywhere
   *
   * @param secret The secret from the link
   * @param newPassword The new password
   * @returns The name of the account
   * @throws TokenNotValidError if the link is unknown, expired or already used
   * @throws PasswordTooWeakError if the password is too weak. The link can still be used in this case.
   */
  async resetPassword(secret: string, newPassword: string): Promise<AccountNameDto> {
    return await this.knex.transaction(async (transaction) => {
      const token = await this.useToken(secret, EmailTokenPurpose.RESET_PASSWORD, transaction);
      const userId = token[FieldNameEmailToken.userId];
      await this.localService.updateLocalPassword(userId, newPassword, transaction);
      await transaction(TableSession).where(FieldNameSession.userId, userId).delete();
      const user = await transaction(TableUser)
        .select(FieldNameUser.username)
        .where(FieldNameUser.id, userId)
        .first();
      return AccountNameDto.create({ username: user?.[FieldNameUser.username] ?? '' });
    });
  }

  private ensureMailIsEnabled(): void {
    if (!this.mailService.isEnabled()) {
      throw new FeatureDisabledError('This instance can not send emails');
    }
  }

  private async getLocalUsername(userId: number): Promise<string> {
    const identity = await this.knex(TableIdentity)
      .select(FieldNameIdentity.providerUserId)
      .where(FieldNameIdentity.userId, userId)
      .andWhere(FieldNameIdentity.providerType, AuthProviderType.LOCAL)
      .first();
    const user = await this.knex(TableUser)
      .select(FieldNameUser.username)
      .where(FieldNameUser.id, userId)
      .first();
    const username = user?.[FieldNameUser.username] ?? null;
    if (identity === undefined || username === null) {
      throw new NoLocalIdentityError('The user has no local account');
    }
    return username;
  }

  /**
   * Prevents that nodeBook is used to flood somebody's mailbox
   */
  private async ensureLimitIsNotReached(email: string, userId?: number): Promise<void> {
    const oneHourAgo = dateTimeToDB(getCurrentDateTime().minus({ hours: 1 }));
    const recent = await this.knex(TableEmailToken)
      .select(FieldNameEmailToken.email, FieldNameEmailToken.userId)
      .where(FieldNameEmailToken.createdAt, '>', oneHourAgo)
      .andWhere((builder) => {
        void builder.where(FieldNameEmailToken.email, email);
        if (userId !== undefined) {
          void builder.orWhere(FieldNameEmailToken.userId, userId);
        }
      });
    const forAddress = recent.filter((token) => token[FieldNameEmailToken.email] === email);
    const forUser = recent.filter((token) => token[FieldNameEmailToken.userId] === userId);
    if (
      forAddress.length >= MAX_LINKS_PER_ADDRESS_AND_HOUR ||
      forUser.length >= MAX_LINKS_PER_USER_AND_HOUR
    ) {
      throw new TooManyTokensError('Too many emails have been requested. Please try again later.');
    }
  }

  private async createToken(
    userId: number,
    email: string,
    purpose: EmailTokenPurpose,
    lifetime: { days?: number; hours?: number },
  ): Promise<string> {
    const now = getCurrentDateTime();
    const secret = randomBytes(32).toString('base64url');
    await this.knex(TableEmailToken)
      .where(FieldNameEmailToken.expiresAt, '<', dateTimeToDB(now.minus({ days: 1 })))
      .delete();
    await this.knex(TableEmailToken).insert({
      [FieldNameEmailToken.hash]: this.hashSecret(secret),
      [FieldNameEmailToken.userId]: userId,
      [FieldNameEmailToken.purpose]: purpose,
      [FieldNameEmailToken.email]: email,
      [FieldNameEmailToken.createdAt]: dateTimeToDB(now),
      [FieldNameEmailToken.expiresAt]: dateTimeToDB(now.plus(lifetime)),
      [FieldNameEmailToken.usedAt]: null,
    });
    return secret;
  }

  private usableTokens(purpose: EmailTokenPurpose, transaction?: Knex) {
    return (transaction ?? this.knex)<EmailToken>(TableEmailToken)
      .where(FieldNameEmailToken.purpose, purpose)
      .whereNull(FieldNameEmailToken.usedAt)
      .andWhere(FieldNameEmailToken.expiresAt, '>', dateTimeToDB(getCurrentDateTime()));
  }

  private async useToken(
    secret: string,
    purpose: EmailTokenPurpose,
    transaction: Knex,
  ): Promise<EmailToken> {
    const hash = this.hashSecret(secret);
    // Updating first makes sure that a link can't be used twice at the same time
    const updated = await this.usableTokens(purpose, transaction)
      .andWhere(FieldNameEmailToken.hash, hash)
      .update({ [FieldNameEmailToken.usedAt]: dateTimeToDB(getCurrentDateTime()) });
    const token = await transaction<EmailToken>(TableEmailToken)
      .select()
      .where(FieldNameEmailToken.hash, hash)
      .first();
    if (updated !== 1 || token === undefined) {
      throw new TokenNotValidError('The link is not valid anymore');
    }
    return token;
  }

  private async invalidateTokens(
    userId: number,
    purpose: EmailTokenPurpose,
    transaction?: Knex,
  ): Promise<void> {
    await this.usableTokens(purpose, transaction)
      .andWhere(FieldNameEmailToken.userId, userId)
      .update({ [FieldNameEmailToken.usedAt]: dateTimeToDB(getCurrentDateTime()) });
  }

  private hashSecret(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  /**
   * Builds a link for an email. The secret is placed after the hash sign, because browsers don't send this part to
   * the server. That way, it doesn't appear in log files.
   */
  private buildLink(page: string, secret: string): string {
    return new URL(`/${page}#${secret}`, this.appConfig.baseUrl).toString();
  }
}
