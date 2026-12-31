/*
 * SPDX-FileCopyrightText: 2026 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { basicCompletion, codeFenceRegex } from './basic-completion'
import { nodeBookFirstCompletion } from './nodebook-first-completion'
import { CompletionContext } from '@codemirror/autocomplete'
import { EditorState } from '@codemirror/state'

const sources = ['```nodeBook\n\n```', '```nodeBook-schema\n\n```', '```mermaid\n\n```', '```nginx\n\n```']
  .map((label) => basicCompletion(codeFenceRegex, label))
  .concat(basicCompletion(/(^|\s)\[/, '[](https://)'))
  .map(nodeBookFirstCompletion)

const suggest = async (doc: string): Promise<string[]> => {
  const context = new CompletionContext(EditorState.create({ doc }), doc.length, false)
  const results = await Promise.all(sources.map((source) => source(context)))
  return results.flatMap((result) => result?.options.map((option) => option.label.split('\n')[0]) ?? [])
}

describe('nodeBookFirstCompletion', () => {
  it.each(['`', '```', 'text\n```', '```n', '```nodeb', '```nodeBook'])(
    'only suggests nodeBook for %j',
    async (doc) => {
      expect(await suggest(doc)).toEqual(['```nodeBook', '```nodeBook-schema'])
    }
  )

  it('suggests other languages when their name is typed', async () => {
    expect(await suggest('```mer')).toContain('```mermaid')
  })

  it('suggests nothing for a closing fence', async () => {
    expect(await suggest('```nodeBook\n# Whale\n```')).toEqual([])
  })

  it('suggests nodeBook again after a closed fence', async () => {
    expect(await suggest('```nodeBook\n# Whale\n```\n\n```')).toEqual(['```nodeBook', '```nodeBook-schema'])
  })

  it('keeps other completions', async () => {
    expect(await suggest('see [')).toEqual(['[](https://)'])
  })
})
