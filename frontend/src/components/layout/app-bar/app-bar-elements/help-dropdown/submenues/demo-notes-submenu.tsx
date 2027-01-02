/*
 * SPDX-FileCopyrightText: 2025 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { DropdownHeader } from '../dropdown-header'
import { TranslatedDropdownItem } from '../translated-dropdown-item'
import React, { Fragment } from 'react'
import {
  Book as IconBook,
  Collection as IconCollection,
  Diagram2 as IconDiagram,
  Lightbulb as IconLightbulb,
  Mortarboard as IconMortarboard,
  QuestionCircle as IconQuestionCircle,
  Stars as IconStars
} from 'react-bootstrap-icons'

/**
 * Renders the demo notes submenu for the help dropdown.
 */
export const DemoNotesSubmenu: React.FC = () => {
  return (
    <Fragment>
      <DropdownHeader i18nKey={'appbar.help.demoNotes.header'} />
      <TranslatedDropdownItem i18nKey={'appbar.help.demoNotes.canvas'} icon={IconDiagram} href={'/canvas'} />
      <TranslatedDropdownItem
        i18nKey={'appbar.help.demoNotes.canvasGuide'}
        icon={IconQuestionCircle}
        href={'/s/canvas-guide'}
      />
      <TranslatedDropdownItem i18nKey={'appbar.help.demoNotes.tutorial'} icon={IconMortarboard} href={'/s/tutorial'} />
      <TranslatedDropdownItem
        i18nKey={'appbar.help.demoNotes.primer'}
        icon={IconLightbulb}
        href={'/s/thinking-primer'}
      />
      <TranslatedDropdownItem i18nKey={'appbar.help.demoNotes.examples'} icon={IconCollection} href={'/s/examples'} />
      <TranslatedDropdownItem i18nKey={'appbar.help.demoNotes.nodeBook'} icon={IconBook} href={'/s/nodeBook'} />
      <TranslatedDropdownItem i18nKey={'appbar.help.demoNotes.features'} icon={IconStars} href={'/n/features'} />
    </Fragment>
  )
}
