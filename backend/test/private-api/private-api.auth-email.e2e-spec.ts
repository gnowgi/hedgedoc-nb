/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
/* oxlint-disable @typescript-eslint/no-unsafe-assignment */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { FieldNameEmailToken, FieldNameUser, TableEmailToken } from '@hedgedoc/database';
import { Knex } from 'knex';
import { getConnectionToken } from 'nest-knexjs';
import request from 'supertest';

import { PRIVATE_API_PREFIX } from '../../src/app.module';
import { createDefaultMockAppConfig } from '../../src/config/mock/app.config.mock';
import { MailService } from '../../src/mail/mail.service';
import { TestSetup, TestSetupBuilder } from '../test-setup';
import { extendAgentWithCsrf } from './utils/setup-agent';

const AUTH = `${PRIVATE_API_PREFIX}/auth/local`;
const username = 'teacher';
const password = 'test_password';
const newPassword = 'another_good_one';
const email = 'teacher@example.org';

interface Mail {
  to: string;
  subject: string;
  text: string;
}

describe('Email address of local accounts', () => {
  let testSetup: TestSetup;
  let knex: Knex;
  let mails: Mail[];
  let agent: request.SuperAgentTest;

  const newAgent = () => extendAgentWithCsrf(request.agent(testSetup.app.getHttpServer()));

  const register = async (name: string, address?: string) => {
    const newUser = await newAgent();
    await newUser
      .post(AUTH)
      .send({ username: name, displayName: name, password, email: address })
      .expect(201);
    return newUser;
  };

  const waitForMails = async (count: number) => {
    for (let attempt = 0; attempt < 100 && mails.length < count; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(mails).toHaveLength(count);
    return mails[count - 1];
  };

  // Used where nothing should be sent
  const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

  const secretsOf = (mail: Mail) =>
    [...mail.text.matchAll(/https?:\/\/\S+#(\S+)/g)].map((match) => match[1]);

  const login = async (name: string, pass: string, status: number) => {
    await (
      await newAgent()
    )
      .post(`${AUTH}/login`)
      .send({ username: name, password: pass })
      .expect(status);
  };

  const registerAndConfirm = async (name: string, address: string) => {
    const mailCount = mails.length + 1;
    const newUser = await register(name, address);
    const [token] = secretsOf(await waitForMails(mailCount));
    await agent.post(`${AUTH}/email/confirm`).send({ token }).expect(201);
    return newUser;
  };

  const requestReset = async (address: string) => {
    await agent.post(`${AUTH}/password-reset`).send({ email: address }).expect(201);
  };

  beforeEach(async () => {
    testSetup = await TestSetupBuilder.create({
      appConfigMock: { ...createDefaultMockAppConfig(), baseUrl: 'https://md.example.com' },
    }).build();
    await testSetup.init();
    knex = testSetup.moduleRef.get<Knex>(getConnectionToken(), { strict: false });
    mails = [];
    jest
      .spyOn(testSetup.moduleRef.get(MailService, { strict: false }), 'sendMail')
      .mockImplementation((to, subject, text) => {
        mails.push({ to, subject, text });
        return Promise.resolve();
      });
    agent = await newAgent();
  });

  afterEach(async () => {
    await testSetup.cleanup();
    jest.restoreAllMocks();
  });

  it('works without an email address', async () => {
    const user = await register(username);
    await settle();
    expect(mails).toHaveLength(0);
    const response = await user.get(`${AUTH}/email`).expect(200);
    expect(response.body).toEqual({ email: null, pendingEmail: null });
  });

  it('stores the address from the registration only after the confirmation', async () => {
    const user = await register(username, ' Teacher@Example.org ');
    const mail = await waitForMails(1);
    expect(mail.to).toBe(email);
    expect(mail.text).toContain(username);
    expect((await user.get(`${AUTH}/email`)).body).toEqual({ email: null, pendingEmail: email });

    const [token] = secretsOf(mail);
    const response = await agent.post(`${AUTH}/email/confirm`).send({ token }).expect(201);
    expect(response.body).toEqual({ username });
    expect((await user.get(`${AUTH}/email`)).body).toEqual({ email, pendingEmail: null });

    await agent.post(`${AUTH}/email/confirm`).send({ token }).expect(401);
  });

  it('registers the user even if the email can not be sent', async () => {
    jest
      .spyOn(testSetup.moduleRef.get(MailService, { strict: false }), 'sendMail')
      .mockRejectedValue(new Error('mail server is down'));
    await register(username, email);
    await settle();
    await login(username, password, 201);
    expect(mails).toHaveLength(0);
  });

  it('rejects an invalid address on registration', async () => {
    await agent
      .post(AUTH)
      .send({ username, displayName: username, password, email: 'not-an-address' })
      .expect(400);
  });

  it('lets users add an address later with their password', async () => {
    const user = await register(username);
    await user.put(`${AUTH}/email`).send({ email, password: 'wrong_password' }).expect(401);
    expect(mails).toHaveLength(0);
    await user.put(`${AUTH}/email`).send({ email, password }).expect(200);
    await user.post(`${AUTH}/email/resend`).send().expect(201);
    expect(mails).toHaveLength(2);

    // Only the newest link works
    await agent
      .post(`${AUTH}/email/confirm`)
      .send({ token: secretsOf(mails[0])[0] })
      .expect(401);
    await agent
      .post(`${AUTH}/email/confirm`)
      .send({ token: secretsOf(mails[1])[0] })
      .expect(201);
  });

  it('requires a login to read or change the address', async () => {
    await agent.get(`${AUTH}/email`).expect(401);
    await agent.put(`${AUTH}/email`).send({ email, password }).expect(401);
    await agent.post(`${AUTH}/email/resend`).send().expect(401);
  });

  it('tells the previous address about a change', async () => {
    const user = await registerAndConfirm(username, email);
    await requestReset(email);
    const [oldResetToken] = secretsOf(await waitForMails(2));
    await user.put(`${AUTH}/email`).send({ email: 'new@example.org', password }).expect(200);
    expect((await user.get(`${AUTH}/email`)).body).toEqual({
      email,
      pendingEmail: 'new@example.org',
    });
    await agent
      .post(`${AUTH}/email/confirm`)
      .send({ token: secretsOf(mails[2])[0] })
      .expect(201);
    expect((await waitForMails(4)).to).toBe(email);
    await agent
      .post(`${AUTH}/password-reset/confirm`)
      .send({ token: oldResetToken, newPassword })
      .expect(401);
  });

  it('limits the number of emails', async () => {
    const user = await register(username);
    for (let count = 0; count < 5; count++) {
      await user.put(`${AUTH}/email`).send({ email, password }).expect(200);
    }
    await user.put(`${AUTH}/email`).send({ email, password }).expect(400);
    expect(mails).toHaveLength(5);
  });

  it('resets the password once and logs out all sessions', async () => {
    const user = await registerAndConfirm(username, email);
    await requestReset('TEACHER@example.org');
    const mail = await waitForMails(2);
    expect(mail.text).toContain(`Username: ${username}`);
    const [token] = secretsOf(mail);

    await agent
      .post(`${AUTH}/password-reset/confirm`)
      .send({ token, newPassword: 'test1234' })
      .expect(400);
    const response = await agent
      .post(`${AUTH}/password-reset/confirm`)
      .send({ token, newPassword })
      .expect(201);
    expect(response.body).toEqual({ username });

    await user.get(`${PRIVATE_API_PREFIX}/me`).expect(401);
    await login(username, password, 401);
    await login(username, newPassword, 201);
    await agent
      .post(`${AUTH}/password-reset/confirm`)
      .send({ token, newPassword: 'yet_another_one' })
      .expect(401);
  });

  it('sends a link for every account that uses the address', async () => {
    await registerAndConfirm(username, email);
    await registerAndConfirm('second', email);
    await requestReset(email);
    const mail = await waitForMails(3);
    const secrets = secretsOf(mail);
    expect(secrets).toHaveLength(2);
    await agent
      .post(`${AUTH}/password-reset/confirm`)
      .send({ token: secrets[1], newPassword })
      .expect(201);
    await login(username, password, 201);
    await login('second', newPassword, 201);
  });

  it('does not tell or send anything for unknown or unconfirmed addresses', async () => {
    await register(username, email);
    await waitForMails(1);
    await requestReset(email);
    await requestReset('nobody@example.org');
    await settle();
    expect(mails).toHaveLength(1);
  });

  it('does not accept expired or exchanged links', async () => {
    await registerAndConfirm(username, email);
    await requestReset(email);
    const [token] = secretsOf(await waitForMails(2));
    await agent.post(`${AUTH}/email/confirm`).send({ token }).expect(401);
    await knex(TableEmailToken).update({
      [FieldNameEmailToken.expiresAt]: '2020-01-01 00:00:00.000',
    });
    await agent.post(`${AUTH}/password-reset/confirm`).send({ token, newPassword }).expect(401);
  });

  it('makes reset links useless after the password was changed', async () => {
    const user = await registerAndConfirm(username, email);
    await requestReset(email);
    const [token] = secretsOf(await waitForMails(2));
    await user.put(AUTH).send({ currentPassword: password, newPassword }).expect(200);
    await agent
      .post(`${AUTH}/password-reset/confirm`)
      .send({ token, newPassword: 'yet_another_one' })
      .expect(401);
  });

  it('stores neither the secret nor leaves anything behind for deleted users', async () => {
    await register(username, email);
    const [token] = secretsOf(await waitForMails(1));
    const rows = await knex(TableEmailToken).select();
    expect(JSON.stringify(rows)).not.toContain(token);
    const userId = await testSetup.usersService.getUserIdByUsername(username);
    expect((await testSetup.usersService.getUserById(userId))[FieldNameUser.email]).toBeNull();
    await testSetup.usersService.deleteUser(userId);
    await agent.post(`${AUTH}/email/confirm`).send({ token }).expect(401);
  });
});
