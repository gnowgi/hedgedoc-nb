/*
 * SPDX-FileCopyrightText: 2026 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { ContentEdits } from '../formatters/types/changes'
import type { CursorSelection } from '../formatters/types/cursor-selection'
import { graphTemplates, schemaTemplate, insertGraph, insertGraphLine } from './insert-nodebook'
import { getOperationsFromCnl, operationsToGraph, parseSchemaBlock } from '@nodebook/core'

/** Applies the edits to a text in which "|" marks the cursor and marks the resulting selection with "«»" */
const apply = (
  marked: string,
  run: (content: string, selection: CursorSelection) => [ContentEdits, CursorSelection]
) => {
  const from = marked.indexOf('|')
  const content = marked.replace('|', '')
  const [[edit], selection] = run(content, { from })
  const result = content.slice(0, edit.from) + edit.insert + content.slice(edit.to)
  const to = selection.to ?? selection.from
  return result.slice(0, selection.from) + '«' + result.slice(selection.from, to) + '»' + result.slice(to)
}
const graph = (marked: string) => apply(marked, (c, s) => insertGraph(c, s, { cnl: '# A', select: 'A' }))
const line = (marked: string, name: 'node' | 'relation' | 'property') =>
  apply(marked, (c, s) => insertGraphLine(c, s, name))

describe('insertGraph', () => {
  it.each([
    ['an empty note', '|', '```nodeBook\n# «A»\n```\n'],
    ['the middle of a line', 'he|llo\nnext', 'hello\n\n```nodeBook\n# «A»\n```\n\nnext'],
    ['the end of a text', 'hello|', 'hello\n\n```nodeBook\n# «A»\n```\n'],
    ['another block', '```nodebook\n# B|\n```\n\nend', '```nodebook\n# B\n```\n\n```nodeBook\n# «A»\n```\n\nend']
  ])('works in %s', (_, before, after) => expect(graph(before)).toBe(after))

  it.each(Object.entries(graphTemplates))('has a template without errors: %s', (_, { cnl, select }) => {
    expect(cnl.split('\n')[0]).toContain(select)
    expect(operationsToGraph(getOperationsFromCnl(cnl)).errors).toEqual([])
  })
})

describe('schemaTemplate', () => {
  it('defines a relation and an attribute', () => {
    const { schemas, errors } = parseSchemaBlock(schemaTemplate.cnl)
    expect(errors).toEqual([])
    expect(schemas.relationTypes).toHaveLength(1)
    expect(schemas.attributeTypes).toHaveLength(1)
  })
  it('is inserted as a schema block', () =>
    expect(apply('|', (c, s) => insertGraph(c, s, schemaTemplate, 'nodeBook-schema'))).toContain(
      '```nodeBook-schema\nrelationType: «older than»,'
    ))
})

describe('insertGraphLine', () => {
  const block = '```nodeBook\n# B [class]|\n<is_a> C;\n\n# D [class]\n```\nend'

  it('adds a relation below the cursor', () =>
    expect(line(block, 'relation')).toBe(
      '```nodeBook\n# B [class]\n<«is_a»> Other node;\n<is_a> C;\n\n# D [class]\n```\nend'
    ))
  it('adds a node at the end of the block', () =>
    expect(line(block, 'node')).toBe(
      '```nodeBook\n# B [class]\n<is_a> C;\n\n# D [class]\n\n# «New node» [class]\n```\nend'
    ))
  it('adds a node to an empty block', () =>
    expect(line('```nodebook\n|\n```', 'property')).toContain('# New node [class]\n«property»: value;\n```'))
  it('works with the cursor on the closing fence', () =>
    expect(line('```nodeBook\n# B\n```|', 'property')).toBe('```nodeBook\n# B\n«property»: value;\n```'))
  it('closes an open block', () =>
    expect(line('```nodeBook\n|', 'node')).toBe('```nodeBook\n# «New node» [class]\n```\n'))
  it('creates a block outside of graphs', () =>
    expect(line('text|', 'relation')).toBe('text\n\n```nodeBook\n# New node [class]\n<«is_a»> Other node;\n```\n'))
})
