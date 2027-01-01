/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/* oxlint-disable */
const {
  FieldNameEmailToken,
  FieldNameUser,
  TableEmailToken,
  TableUser,
} = require('@hedgedoc/database');

const up = async function (knex) {
  await knex.schema.createTable(TableEmailToken, (table) => {
    table.string(FieldNameEmailToken.hash, 64).primary();
    table
      .integer(FieldNameEmailToken.userId)
      .unsigned()
      .notNullable()
      .references(FieldNameUser.id)
      .inTable(TableUser)
      .onDelete('CASCADE');
    table.string(FieldNameEmailToken.purpose, 32).notNullable();
    table.string(FieldNameEmailToken.email).notNullable();
    table.timestamp(FieldNameEmailToken.createdAt, { useTz: false, precision: 3 }).notNullable();
    table.timestamp(FieldNameEmailToken.expiresAt, { useTz: false, precision: 3 }).notNullable();
    table.timestamp(FieldNameEmailToken.usedAt, { useTz: false, precision: 3 }).nullable();

    table.index([FieldNameEmailToken.userId], 'idx_email_token_user_id');
    table.index([FieldNameEmailToken.email], 'idx_email_token_email');
  });
};

const down = async function (knex) {
  await knex.schema.dropTableIfExists(TableEmailToken);
};

module.exports = {
  up,
  down,
};
