/*
 * SPDX-FileCopyrightText: 2026 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { ContentEdits } from '../formatters/types/changes'
import type { CursorSelection } from '../formatters/types/cursor-selection'

/**
 * Example graphs that render without any change. The first name is selected after inserting, so that typing replaces it.
 */
export const graphTemplates = {
  conceptMap: {
    cnl: '# Whale [class]\n<is_a> Mammal;\nlives in: ocean;\n\n# Mammal [class]\n<is_a> Animal;',
    select: 'Whale'
  },
  mindMap: { cnl: '# Water <has>\n- Sources\n  - Rain\n  - River\n- Uses\n  - Drinking\n  - Farming', select: 'Water' },
  process: {
    cnl: '# Photosynthesis [Transition]\n<has prior_state> 6 CO2;\n<has prior_state> 6 H2O;\n<has post_state> Glucose;\n<has post_state> 6 O2;',
    select: 'Photosynthesis'
  },
  states: {
    cnl: '# Frog [class]\nbreathes with: lungs;\n<lives on> Land;\n\n## tadpole\nbreathes with: gills;\n<lives in> Water;',
    select: 'Frog'
  },
  question: {
    cnl: '# Whale [class]\n<is_a> Mammal;\n\n# Mammal [class]\n<is_a> Animal;\n\nwho <is_a> Animal;',
    select: 'Whale'
  }
} as const

/**
 * Defines a new relation and a new attribute. They can be used in every graph of the note.
 */
export const schemaTemplate = {
  cnl: 'relationType: older than, Was born before, transitive: true, inverse: younger than\nattributeType: height, float, How tall it is, unit: cm',
  select: 'older than'
} as const

/**
 * Lines that can be added to an existing graph.
 */
export const graphLines = {
  node: { cnl: '# New node [class]', select: 'New node' },
  relation: { cnl: '<is_a> Other node;', select: 'is_a' },
  property: { cnl: 'property: value;', select: 'property' }
} as const

export type GraphTemplateName = keyof typeof graphTemplates
export type GraphLineName = keyof typeof graphLines

interface Snippet {
  cnl: string
  select: string
}

interface Fence {
  isNodeBook: boolean
  /** Start of the first line after the opening fence */
  contentFrom: number
  /** Start of the closing fence, or the end of the document if the fence is still open */
  contentTo: number
  /** End of the closing fence line */
  to: number
}

const findFenceAt = (content: string, position: number): Fence | undefined => {
  let offset = 0
  let open: { from: number; contentFrom: number; isNodeBook: boolean } | undefined
  for (const line of content.split('\n')) {
    const lineEnd = offset + line.length
    if (open && /^[ \t]*```[ \t]*$/.test(line)) {
      if (position >= open.from && position <= lineEnd) {
        return { isNodeBook: open.isNodeBook, contentFrom: open.contentFrom, contentTo: offset, to: lineEnd }
      }
      open = undefined
    } else if (!open && /^[ \t]*```/.test(line)) {
      open = {
        from: offset,
        contentFrom: Math.min(lineEnd + 1, content.length),
        isNodeBook: /^[ \t]*```[ \t]*nodebook[ \t]*$/i.test(line)
      }
    }
    offset = lineEnd + 1
  }
  return open && position >= open.from
    ? { isNodeBook: open.isNodeBook, contentFrom: open.contentFrom, contentTo: content.length, to: content.length }
    : undefined
}

const insertAt = (
  position: number,
  before: string,
  snippet: Snippet,
  after: string
): [ContentEdits, CursorSelection] => {
  const insert = before + snippet.cnl + after
  const from = position + before.length + snippet.cnl.indexOf(snippet.select)
  return [[{ from: position, to: position, insert }], { from, to: from + snippet.select.length }]
}

const endOfLine = (content: string, position: number): number => {
  const end = content.indexOf('\n', position)
  return end === -1 ? content.length : end
}

/**
 * Inserts a complete nodeBook block below the line of the cursor. If the cursor is inside a code block, then the new block is inserted below it.
 *
 * @param content The content of the note
 * @param selection The current cursor selection
 * @param snippet The content of the new block
 * @param language The language of the new block
 * @return the edits and the new selection
 */
export const insertGraph = (
  content: string,
  selection: CursorSelection,
  snippet: Snippet,
  language: 'nodeBook' | 'nodeBook-schema' = 'nodeBook'
): [ContentEdits, CursorSelection] => {
  const cursor = selection.to ?? selection.from
  const position = findFenceAt(content, cursor)?.to ?? endOfLine(content, cursor)
  const above = content.slice(0, position)
  const below = content.slice(position)
  const before = above.trim() === '' || above.endsWith('\n\n') ? '' : above.endsWith('\n') ? '\n' : '\n\n'
  const after = below === '' ? '\n' : below.startsWith('\n\n') || below === '\n' ? '' : '\n'
  return insertAt(position, before + '```' + language + '\n', snippet, '\n```' + after)
}

/**
 * Adds a line to the nodeBook block at the cursor. Nodes are added at the end of the block, because the lines below a node belong to that node.
 * Creates a new block if the cursor isn't inside a nodeBook block.
 *
 * @param content The content of the note
 * @param selection The current cursor selection
 * @param name The kind of line to add
 * @return the edits and the new selection
 */
export const insertGraphLine = (
  content: string,
  selection: CursorSelection,
  name: GraphLineName
): [ContentEdits, CursorSelection] => {
  const snippet = graphLines[name]
  const cursor = selection.to ?? selection.from
  const fence = findFenceAt(content, cursor)
  const snippetWithNode = name === 'node' ? snippet : { ...snippet, cnl: graphLines.node.cnl + '\n' + snippet.cnl }

  if (!fence?.isNodeBook) {
    return insertGraph(content, selection, snippetWithNode)
  }

  const cursorInContent = Math.min(Math.max(cursor, fence.contentFrom), fence.contentTo)
  const lineEnd = Math.min(endOfLine(content, cursorInContent), fence.contentTo)
  const hasNodeAbove = /^[ \t]*#/m.test(content.slice(fence.contentFrom, lineEnd))

  if (name === 'node' || !hasNodeAbove) {
    const existing = content.slice(fence.contentFrom, fence.contentTo)
    const separator = existing.trim() === '' || existing.endsWith('\n\n') ? '' : existing.endsWith('\n') ? '\n' : '\n\n'
    const isUnclosed = fence.contentTo === fence.to
    return insertAt(fence.contentTo, separator, snippetWithNode, isUnclosed ? '\n```\n' : '\n')
  }

  return lineEnd === fence.contentTo && content[lineEnd - 1] === '\n'
    ? insertAt(lineEnd, '', snippet, '\n')
    : insertAt(lineEnd, '\n', snippet, '')
}
