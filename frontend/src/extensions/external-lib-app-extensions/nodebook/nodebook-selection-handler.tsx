/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { useCodemirrorReferenceContext } from '../../../components/editor-page/change-content-context/codemirror-reference-context'
import { useExtensionEventEmitterHandler } from '../../../components/markdown-renderer/hooks/use-extension-event-emitter'
import type { NodeBookSelection } from './nodebook-selection'
import { findSelectedLines, NODEBOOK_SELECTION_EVENT } from './nodebook-selection'
import { markSelectedLines } from './nodebook-selection-editor-extension'
import { EditorView } from '@codemirror/view'
import type React from 'react'
import { useCallback } from 'react'

/**
 * Highlights the sentences of the node or link that is selected in a nodeBook graph.
 */
export const NodeBookSelectionHandler: React.FC = () => {
  const [view] = useCodemirrorReferenceContext()
  const onSelection = useCallback(
    (selection: NodeBookSelection) => {
      if (!view) return
      const { doc } = view.state
      const lines = findSelectedLines(doc.toString(), selection)
      // While somebody types, the graph is a bit behind the text. The marks move along with the text until then.
      if (lines.length === 0 && selection.lines.length > 0) return
      view.dispatch({ effects: markSelectedLines.of(lines) })
      if (lines.length > 0 && !view.hasFocus) {
        view.dispatch({
          effects: EditorView.scrollIntoView(doc.line(Math.min(...lines) + 1).from, { y: 'nearest', yMargin: 80 })
        })
      }
    },
    [view]
  )
  useExtensionEventEmitterHandler(NODEBOOK_SELECTION_EVENT, onSelection)
  return null
}
