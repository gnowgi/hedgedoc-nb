/*
 * SPDX-FileCopyrightText: 2022 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { useTranslatedText } from '../../../hooks/common/use-translated-text'
import type { CommonFieldProps } from './fields'
import React from 'react'
import { Form } from 'react-bootstrap'
import { Trans } from 'react-i18next'

interface CurrentPasswordFieldProps extends CommonFieldProps {
  labelI18nKey?: string
}

/**
 * Renders an input field for the current password when changing passwords.
 *
 * @param onChange Hook that is called when the entered password changes.
 * @param labelI18nKey The translation key for the label
 */
export const CurrentPasswordField: React.FC<CurrentPasswordFieldProps> = ({
  onChange,
  labelI18nKey = 'profile.changePassword.old'
}) => {
  const placeholderText = useTranslatedText('login.auth.password')

  return (
    <Form.Group>
      <Form.Label>
        <Trans i18nKey={labelI18nKey} />
      </Form.Label>
      <Form.Control
        type='password'
        size='sm'
        onChange={onChange}
        placeholder={placeholderText}
        autoComplete='current-password'
        required
      />
    </Form.Group>
  )
}
