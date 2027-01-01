/*
 * SPDX-FileCopyrightText: 2026 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { cypressId } from '../../../../../utils/cypress-attribute'
import { UiIcon } from '../../../../common/icons/ui-icon'
import { useCodemirrorReferenceContext } from '../../../change-content-context/codemirror-reference-context'
import { changeEditorContent } from '../../../change-content-context/use-change-editor-content-callback'
import type { ContentFormatter } from '../../../change-content-context/use-change-editor-content-callback'
import type { GraphLineName, GraphTemplateName } from './insert-nodebook'
import { graphLines, graphTemplates, schemaTemplate, insertGraph, insertGraphLine } from './insert-nodebook'
import React, { useCallback } from 'react'
import { Dropdown } from 'react-bootstrap'
import { Diagram3 as IconDiagram } from 'react-bootstrap-icons'
import { Trans, useTranslation } from 'react-i18next'

const templateNames = Object.keys(graphTemplates) as GraphTemplateName[]
const lineNames = Object.keys(graphLines) as GraphLineName[]

/**
 * Renders a toolbar menu that inserts nodeBook graphs and adds lines to them, so that users don't need to know the syntax of code blocks.
 */
export const NodeBookMenuButton: React.FC = () => {
  const { t } = useTranslation('', { keyPrefix: 'editor.editorToolbar.nodeBook' })
  const [editor] = useCodemirrorReferenceContext()

  const insert = useCallback(
    (formatter: ContentFormatter) => {
      if (!editor) {
        return
      }
      changeEditorContent(editor, formatter)
      // The dropdown moves the focus back to its button after closing. The editor needs it for typing over the selected name.
      setTimeout(() => {
        editor.focus()
        editor.dispatch({ scrollIntoView: true })
      }, 0)
    },
    [editor]
  )

  return (
    <Dropdown className={'mx-1'}>
      <Dropdown.Toggle
        variant={'outline-secondary'}
        className={'text-body-emphasis'}
        title={t('title')}
        {...cypressId('toolbar.nodeBook')}>
        <UiIcon icon={IconDiagram} /> nodeBook
      </Dropdown.Toggle>
      <Dropdown.Menu>
        <Dropdown.Header>
          <Trans i18nKey={'editor.editorToolbar.nodeBook.newGraph'} />
        </Dropdown.Header>
        {templateNames.map((name) => (
          <Dropdown.Item
            key={name}
            as={'button'}
            {...cypressId(`toolbar.nodeBook.${name}`)}
            onClick={() =>
              insert(({ markdownContent, currentSelection }) =>
                insertGraph(markdownContent, currentSelection, graphTemplates[name])
              )
            }>
            {t(name)}
          </Dropdown.Item>
        ))}
        <Dropdown.Divider />
        <Dropdown.Header>
          <Trans i18nKey={'editor.editorToolbar.nodeBook.addToGraph'} />
        </Dropdown.Header>
        {lineNames.map((name) => (
          <Dropdown.Item
            key={name}
            as={'button'}
            {...cypressId(`toolbar.nodeBook.${name}`)}
            onClick={() =>
              insert(({ markdownContent, currentSelection }) =>
                insertGraphLine(markdownContent, currentSelection, name)
              )
            }>
            {t(name)}
          </Dropdown.Item>
        ))}
        <Dropdown.Divider />
        <Dropdown.Header>
          <Trans i18nKey={'editor.editorToolbar.nodeBook.defineWords'} />
        </Dropdown.Header>
        <Dropdown.Item
          as={'button'}
          {...cypressId('toolbar.nodeBook.schema')}
          onClick={() =>
            insert(({ markdownContent, currentSelection }) =>
              insertGraph(markdownContent, currentSelection, schemaTemplate, 'nodeBook-schema')
            )
          }>
          {t('schema')}
        </Dropdown.Item>
      </Dropdown.Menu>
    </Dropdown>
  )
}
