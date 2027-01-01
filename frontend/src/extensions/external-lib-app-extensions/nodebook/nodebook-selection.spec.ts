/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { findSelectedLines } from './nodebook-selection'

describe('findSelectedLines', () => {
  const code = '# Egg\n<is> Round;\n'
  const note = `# Title\n\n\`\`\`nodeBook\n${code}\`\`\`\n\n\`\`\`nodebook\n${code}\`\`\`\n`

  it('finds the lines in the note', () =>
    expect(findSelectedLines(note, { code, copy: 0, lines: [0, 1] })).toEqual([3, 4]))
  it('tells graphs with the same text apart', () =>
    expect(findSelectedLines(note, { code, copy: 1, lines: [1] })).toEqual([9]))
  it('finds quoted and indented graphs', () =>
    expect(findSelectedLines('> ```nodeBook\n> # Egg\n> <is> Round;\n> ```', { code, copy: 0, lines: [1] })).toEqual([
      2
    ]))
  it('ignores other code blocks and graphs that have changed', () => {
    expect(findSelectedLines('```nodeBook-analyze\n# Egg\n<is> Round;\n```', { code, copy: 0, lines: [0] })).toEqual([])
    expect(findSelectedLines('```nodeBook\n# Egg\n<is> Oval;\n```', { code, copy: 0, lines: [0] })).toEqual([])
    expect(findSelectedLines('```nodeBook\n# Egg\n<is> Round;\nmore\n```', { code, copy: 0, lines: [0] })).toEqual([])
  })
})
