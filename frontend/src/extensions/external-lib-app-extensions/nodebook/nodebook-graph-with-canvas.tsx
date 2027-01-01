/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { CodeProps } from '../../../components/markdown-renderer/replace-components/code-block-component-replacer'
import { NodeBookGraph } from '@nodebook/react'
import React from 'react'

/**
 * Renders a nodeBook graph with a button that opens a copy of it in the canvas.
 *
 * @param code The CNL text of the graph
 */
export const NodeBookGraphWithCanvas: React.FC<CodeProps> = ({ code }) => (
  <NodeBookGraph code={code} canvasUrl='/canvas' />
)
