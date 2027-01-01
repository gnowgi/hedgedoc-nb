/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { describe, expect, it } from 'vitest'
import { fileNameFor, findPages, writePage } from './page'

const markdown = `---
title: x
---
# Trip

\`\`\`nodeBook
# A [class]
\`\`\`
between

\`\`\`\`markdown
\`\`\`nodeBook
# Example
\`\`\`
\`\`\`\`

\`\`\`\`NodeBook
# B
\`\`\`description
hi
\`\`\`
\`\`\`\`

\`\`\`nodeBook-schema
relationType: x, y
\`\`\`
end`

describe('markdown pages', () => {
  const pages = findPages('trip.md', markdown)
  it('finds graphs, but not examples in code blocks or schemas', () =>
    expect(pages.map((p) => p.text)).toEqual(['# A [class]\n', '# B\n```description\nhi\n```\n']))
  it('keeps an unchanged page as it is', () =>
    pages.forEach((p) => expect(writePage(p, p.text)).toBe(markdown)))
  it('changes only the graph', () => {
    expect(writePage(pages[0], '# C\n')).toBe(markdown.replace('# A [class]', '# C'))
    expect(writePage(pages[0], '# C\n```description\nx\n```')).toContain(
      '\n````nodeBook\n# C\n```description\nx\n```\n````\nbetween'
    )
  })
  it('keeps Windows line ends', () => {
    const [page] = findPages('a.md', 'x\r\n```nodeBook\r\n# A\r\n```\r\ny\r\n')
    expect(page.text).toBe('# A\n')
    expect(writePage(page, '# A\n<eats> B;\n')).toBe(
      'x\r\n```nodeBook\r\n# A\r\n<eats> B;\r\n```\r\ny\r\n'
    )
  })
  it('finds nothing in other files', () => expect(findPages('a.md', '# A\n\ntext')).toEqual([]))
  it('makes file names', () => {
    expect(fileNameFor(' पानी: a/b? ')).toBe('पानी- a-b-.md')
    expect(fileNameFor('..')).toBe('nodebook.md')
  })
})
