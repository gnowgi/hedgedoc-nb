/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { LandingLayout } from '../landing-layout/landing-layout'
import type { PropsWithChildren } from 'react'
import React from 'react'
import { Card, Col, Row } from 'react-bootstrap'
import { Trans, useTranslation } from 'react-i18next'

interface AccountEmailPageProps extends PropsWithChildren {
  titleI18nKey: string
}

/**
 * Layout for the pages that are opened by email links.
 *
 * @param titleI18nKey The translation key for the title
 * @param children The content of the page
 */
export const AccountEmailPage: React.FC<AccountEmailPageProps> = ({ titleI18nKey, children }) => {
  useTranslation()
  return (
    <LandingLayout>
      <Row className='my-3 justify-content-center'>
        <Col md={8} lg={6}>
          <Card>
            <Card.Body className='d-flex flex-column gap-3'>
              <Card.Title as='h1' className='h5 mb-0'>
                <Trans i18nKey={titleI18nKey} />
              </Card.Title>
              {children}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </LandingLayout>
  )
}
