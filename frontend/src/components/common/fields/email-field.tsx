/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { useTranslatedText } from '../../../hooks/common/use-translated-text'
import type { CommonFieldProps } from './fields'
import React from 'react'
import { Form } from 'react-bootstrap'
import { Trans } from 'react-i18next'

interface EmailFieldProps extends CommonFieldProps {
  labelI18nKey?: string
  infoI18nKey?: string
  required?: boolean
}

/**
 * Renders an input field for an email address.
 *
 * @param onChange Hook that is called when the entered address changes.
 * @param value The currently entered address.
 * @param labelI18nKey The translation key for the label
 * @param infoI18nKey The translation key for the text below the field
 * @param required Defines if the form can be sent without an address
 */
export const EmailField: React.FC<EmailFieldProps> = ({
  onChange,
  value,
  labelI18nKey = 'login.auth.email',
  infoI18nKey,
  required = false
}) => {
  const placeholderText = useTranslatedText('login.auth.email')

  return (
    <Form.Group controlId='email'>
      <Form.Label>
        <Trans i18nKey={labelI18nKey} />
      </Form.Label>
      <Form.Control
        type='email'
        size='sm'
        value={value}
        onChange={onChange}
        placeholder={placeholderText}
        autoComplete='email'
        maxLength={254}
        required={required}
      />
      {infoI18nKey && (
        <Form.Text>
          <Trans i18nKey={infoI18nKey} />
        </Form.Text>
      )}
    </Form.Group>
  )
}
