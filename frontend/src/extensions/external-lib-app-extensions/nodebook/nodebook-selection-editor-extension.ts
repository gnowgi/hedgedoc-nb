/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { Extension } from '@codemirror/state'
import { StateEffect, StateField } from '@codemirror/state'
import type { DecorationSet } from '@codemirror/view'
import { Decoration, EditorView } from '@codemirror/view'

/** Marks lines, starting at 0. An empty list removes the marks. */
export const markSelectedLines = StateEffect.define<number[]>()

const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (value, transaction) => {
    let next = value.map(transaction.changes)
    for (const effect of transaction.effects) {
      if (!effect.is(markSelectedLines)) continue
      const { doc } = transaction.state
      next = Decoration.set(
        effect.value
          .filter((line) => line < doc.lines)
          .map((line) => Decoration.line({ class: 'nodebook-selected-line' }).range(doc.line(line + 1).from)),
        true
      )
    }
    return next
  },
  provide: (field) => EditorView.decorations.from(field)
})

/** Shows in the editor which sentences belong to the node or link that is selected in a nodeBook graph. */
export const nodeBookSelectionEditorExtension: Extension = [
  marks,
  EditorView.baseTheme({
    '& .nodebook-selected-line': { backgroundColor: 'rgba(209, 73, 91, 0.2)', boxShadow: 'inset 3px 0 #d1495b' }
  })
]
