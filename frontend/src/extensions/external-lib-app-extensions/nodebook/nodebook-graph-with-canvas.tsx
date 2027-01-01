/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { useExtensionEventEmitter } from '../../../components/markdown-renderer/hooks/use-extension-event-emitter'
import type { CodeProps } from '../../../components/markdown-renderer/replace-components/code-block-component-replacer'
import type { NodeBookSelection } from './nodebook-selection'
import { NODEBOOK_SELECTION_EVENT } from './nodebook-selection'
import { NodeBookGraph } from '@nodebook/react'
import React, { useCallback, useRef } from 'react'

/**
 * Renders a nodeBook graph with a button that opens a copy of it in the canvas.
 * Tells the editor which lines belong to the selected node or link.
 *
 * @param code The CNL text of the graph
 */
export const NodeBookGraphWithCanvas: React.FC<CodeProps> = ({ code }) => {
  const emitter = useExtensionEventEmitter()
  const container = useRef<HTMLDivElement>(null)
  const onSelectLines = useCallback(
    (lines: number[]) => {
      const sameText = [...document.querySelectorAll<HTMLElement>('[data-nodebook-code]')].filter(
        (element) => element.dataset.nodebookCode === code
      )
      const copy = Math.max(0, sameText.indexOf(container.current as HTMLElement))
      emitter?.emit(NODEBOOK_SELECTION_EVENT, { code, copy, lines } satisfies NodeBookSelection)
    },
    [code, emitter]
  )
  return (
    <div ref={container} data-nodebook-code={code}>
      <NodeBookGraph code={code} canvasUrl='/canvas' onSelectLines={onSelectLines} />
    </div>
  )
}
