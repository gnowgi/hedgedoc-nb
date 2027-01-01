/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { StateEffect, StateField } from '@codemirror/state'
import type { Extension } from '@codemirror/state'
import { Decoration, EditorView } from '@codemirror/view'
import type { DecorationSet } from '@codemirror/view'

/** Zero-based line numbers */
export interface Marks {
  chosen: number[]
  unread: number[]
}
export const setMarks = StateEffect.define<Marks>()

const marksField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    let marks = value.map(transaction.changes)
    for (const effect of transaction.effects) {
      if (!effect.is(setMarks)) continue
      const { doc } = transaction.state
      const ranges = (lines: number[], name: string) =>
        lines
          .filter((l) => l < doc.lines)
          .map((l) => Decoration.line({ class: name }).range(doc.line(l + 1).from))
      marks = Decoration.set(
        [
          ...ranges(effect.value.chosen, 'line-chosen'),
          ...ranges(effect.value.unread, 'line-unread')
        ],
        true
      )
    }
    return marks
  },
  provide: (field) => EditorView.decorations.from(field)
})

export const lineMarks: Extension = marksField
