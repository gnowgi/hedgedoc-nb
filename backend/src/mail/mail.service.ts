/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { Inject, Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';

import mailConfiguration, { MailConfig } from '../config/mail.config';
import { MailDeliveryError } from '../errors/errors';
import { ConsoleLoggerService } from '../logger/console-logger.service';

const TIMEOUT_MS = 15 * 1000;

/**
 * Sends plain text emails through the configured mail server
 */
@Injectable()
export class MailService {
  constructor(
    private readonly logger: ConsoleLoggerService,
    @Inject(mailConfiguration.KEY)
    private mailConfig: MailConfig,
  ) {
    this.logger.setContext(MailService.name);
  }

  /**
   * @returns true if a mail server has been configured
   */
  isEnabled(): boolean {
    return this.mailConfig.host !== null;
  }

  /**
   * Hands over an email to the mail server
   *
   * @param to The address of the receiver
   * @param subject The subject of the email
   * @param text The content of the email
   * @throws MailDeliveryError if the mail server did not accept the email
   */
  async sendMail(to: string, subject: string, text: string): Promise<void> {
    const { host, port, encryption, username, password, from } = this.mailConfig;
    if (host === null || from === null) {
      throw new MailDeliveryError('No mail server configured', MailService.name, 'sendMail');
    }
    const transport = createTransport({
      host,
      port,
      secure: encryption === 'tls',
      requireTLS: encryption === 'starttls',
      ignoreTLS: encryption === 'none',
      auth: username !== null ? { user: username, pass: password ?? '' } : undefined,
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
    try {
      await transport.sendMail({
        from,
        // The object form prevents that the address is parsed as a list of addresses
        to: { name: '', address: to },
        subject,
        text,
        headers: { 'Auto-Submitted': 'auto-generated' },
      });
    } catch (error) {
      throw new MailDeliveryError(
        `The mail server did not accept the email: ${String(error)}`,
        MailService.name,
        'sendMail',
      );
    } finally {
      transport.close();
    }
  }
}
