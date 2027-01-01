/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { CnlInsertHandler } from './cnl-insert-handler'
import { NodeBookSelectionHandler } from './nodebook-selection-handler'
import React from 'react'

/**
 * Everything that nodeBook graphs can do in the editor.
 */
export const NodeBookEditorHandlers: React.FC = () => (
  <>
    <CnlInsertHandler />
    <NodeBookSelectionHandler />
  </>
)
