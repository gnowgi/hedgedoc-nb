/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { EmailStatusSchema } from '@hedgedoc/commons';
import { createZodDto } from 'nestjs-zod';

export class EmailStatusDto extends createZodDto(EmailStatusSchema) {}
