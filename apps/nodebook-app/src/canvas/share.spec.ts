/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { describe, expect, it } from 'vitest'
import { codeBlock, newPageAddress, pageContent, textFromHash } from './share'

describe('sharing', () => {
  it('makes a code block', () => expect(codeBlock('# A\n\n')).toBe('```nodeBook\n# A\n```\n'))
  it('uses a longer fence around fences', () =>
    expect(codeBlock('# A\n```description\nx\n```')).toBe(
      '````nodeBook\n# A\n```description\nx\n```\n````\n'
    ))
  it('makes the address of a new page', () => {
    const content = pageContent(' पानी & more ', '# पानी\n<a+b> #1;')
    const address = new URL(newPageAddress('https://example.org/', content)!)
    expect(address.origin + address.pathname).toBe('https://example.org/new')
    expect(address.searchParams.get('content')).toBe(
      '# पानी & more\n\n```nodeBook\n# पानी\n<a+b> #1;\n```\n'
    )
  })
  it('reads the graph that a page sends', () => {
    const text = '# पानी 100%\n<a+b> #1;\n'
    expect(textFromHash('#text=' + encodeURIComponent(text))).toBe(text)
    expect(textFromHash('')).toBeUndefined()
    expect(textFromHash('#text=%E0%A4')).toBeUndefined()
  })
  it('refuses text that is too long for an address', () =>
    expect(newPageAddress('https://example.org', 'अ'.repeat(1400))).toBeUndefined())
})
