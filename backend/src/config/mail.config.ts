/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { registerAs } from '@nestjs/config';
import z from 'zod';

import { parseOptionalNumber, printConfigErrorAndExit } from './utils';
import { buildErrorMessage, extractDescriptionFromZodIssue } from './zod-error-message';

const schema = z
  .object({
    host: z.string().or(z.null()).describe('HD_MAIL_HOST'),
    port: z.number().int().min(1).max(65535).default(587).describe('HD_MAIL_PORT'),
    encryption: z
      .enum(['starttls', 'tls', 'none'])
      .default('starttls')
      .describe('HD_MAIL_ENCRYPTION'),
    username: z.string().or(z.null()).describe('HD_MAIL_USERNAME'),
    password: z.string().or(z.null()).describe('HD_MAIL_PASSWORD'),
    from: z.string().or(z.null()).describe('HD_MAIL_FROM'),
  })
  .superRefine((config, ctx) => {
    if (config.host !== null && config.from === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['from'],
        message: 'Required when HD_MAIL_HOST is set',
      });
    }
  });

export type MailConfig = z.infer<typeof schema>;

export default registerAs('mailConfig', () => {
  const mailConfig = schema.safeParse({
    // An empty value is treated like a missing one, so that the lines can stay in the .env file unfilled
    host: process.env.HD_MAIL_HOST || null,
    port: parseOptionalNumber(process.env.HD_MAIL_PORT || undefined),
    encryption: process.env.HD_MAIL_ENCRYPTION || undefined,
    username: process.env.HD_MAIL_USERNAME || null,
    password: process.env.HD_MAIL_PASSWORD || null,
    from: process.env.HD_MAIL_FROM || null,
  });
  if (mailConfig.error) {
    const errorMessages = mailConfig.error.errors.map((issue) =>
      extractDescriptionFromZodIssue(issue, 'HD_MAIL'),
    );
    return printConfigErrorAndExit(buildErrorMessage(errorMessages));
  }
  return mailConfig.data;
});
