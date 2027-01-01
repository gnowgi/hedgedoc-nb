/*
 * SPDX-FileCopyrightText: 2026 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { CodeBlockComponentReplacer } from './code-block-component-replacer'
import { Element, Text } from 'domhandler'

const extract = (written: string, language: string) =>
  CodeBlockComponentReplacer.extractTextFromCodeNode(
    new Element('code', { 'data-highlight-language': written }, [new Text('# Whale')]),
    language
  )

describe('CodeBlockComponentReplacer', () => {
  it.each(['nodeBook', 'nodebook', 'NodeBook', 'NODEBOOK'])('accepts %s as nodeBook', (written) =>
    expect(extract(written, 'nodeBook')).toBe('# Whale')
  )
  it('does not mix up different languages', () => expect(extract('nodebook-schema', 'nodeBook')).toBeUndefined())
})
