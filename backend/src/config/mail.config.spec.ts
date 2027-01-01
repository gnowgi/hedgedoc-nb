/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import mockedEnv from 'mocked-env';

import mailConfig from './mail.config';

function readConfig(env: Record<string, string>) {
  const restore = mockedEnv(env, { clear: true });
  try {
    return mailConfig();
  } finally {
    restore();
  }
}

/* oxlint-disable @typescript-eslint/naming-convention */
describe('mailConfig', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('is disabled without any settings', () => {
    expect(readConfig({}).host).toBeNull();
  });

  it('is disabled if the settings are left empty', () => {
    const config = readConfig({ HD_MAIL_HOST: '', HD_MAIL_PORT: '', HD_MAIL_FROM: '' });
    expect(config.host).toBeNull();
  });

  it('requires an encrypted connection by default', () => {
    expect(
      readConfig({
        HD_MAIL_HOST: 'mail.example.org',
        HD_MAIL_USERNAME: 'user',
        HD_MAIL_PASSWORD: 'secret',
        HD_MAIL_FROM: 'nodeBook <nodebook@example.org>',
      }),
    ).toEqual({
      host: 'mail.example.org',
      port: 587,
      encryption: 'starttls',
      username: 'user',
      password: 'secret',
      from: 'nodeBook <nodebook@example.org>',
    });
  });

  it.each([
    [{ HD_MAIL_HOST: 'mail.example.org' }, 'HD_MAIL_FROM'],
    [
      { HD_MAIL_HOST: 'mail.example.org', HD_MAIL_FROM: 'a@example.org', HD_MAIL_PORT: 'x' },
      'HD_MAIL_PORT',
    ],
    [
      { HD_MAIL_HOST: 'mail.example.org', HD_MAIL_FROM: 'a@example.org', HD_MAIL_ENCRYPTION: 'x' },
      'HD_MAIL_ENCRYPTION',
    ],
  ])('refuses to start with %p', (env, variable) => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const exit = jest.spyOn(process, 'exit').mockImplementation(() => undefined as never);
    readConfig(env as Record<string, string>);
    expect(error.mock.calls[0][0]).toContain(variable);
    expect(exit).toHaveBeenCalledWith(1);
  });
});
