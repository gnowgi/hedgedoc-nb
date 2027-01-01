/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export const NODEBOOK_SELECTION_EVENT = 'NodeBookSelection'

export interface NodeBookSelection {
  /** The CNL text of the graph in which something is selected */
  code: string
  /** The position of the graph among those with the same text, starting at 0 */
  copy: number
  /** The lines of the text that belong to the selection, starting at 0 */
  lines: number[]
}

/** Code blocks can be indented or quoted */
const plain = (line: string): string => line.replace(/^[\s>]*/, '').trimEnd()

/**
 * Finds the selected lines of a graph in the whole note.
 *
 * @param note The markdown text of the note
 * @param selection What is selected in the graph
 * @return The line numbers in the note, starting at 0. Empty if the graph isn't in the note in this form.
 */
export const findSelectedLines = (note: string, { code, copy, lines }: NodeBookSelection): number[] => {
  const noteLines = note.split('\n').map(plain)
  const codeLines = code.replace(/\n$/, '').split('\n').map(plain)
  let found = -1
  for (let i = 1; i + codeLines.length <= noteLines.length; i++) {
    if (!/^(`{3,}|~{3,})\s*nodebook(?![\w-])/i.test(noteLines[i - 1])) continue
    if (!codeLines.every((line, index) => noteLines[i + index] === line)) continue
    if (!/^(`{3,}|~{3,})$/.test(noteLines[i + codeLines.length] ?? '```')) continue
    found++
    if (found === copy) return lines.map((line) => line + i)
  }
  return []
}
