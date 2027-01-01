/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { ConfigFactoryKeyHost, registerAs } from '@nestjs/config';
import { ConfigFactory } from '@nestjs/config/dist/interfaces';

import { MailConfig } from '../mail.config';

export function createDefaultMockMailConfig(): MailConfig {
  return {
    host: 'mail.example.org',
    port: 587,
    encryption: 'starttls',
    username: null,
    password: null,
    from: 'nodebook@example.org',
  };
}

export function registerMailConfig(
  mailConfig: MailConfig,
): ConfigFactory<MailConfig> & ConfigFactoryKeyHost<MailConfig> {
  return registerAs('mailConfig', (): MailConfig => mailConfig);
}

export default registerMailConfig(createDefaultMockMailConfig());
