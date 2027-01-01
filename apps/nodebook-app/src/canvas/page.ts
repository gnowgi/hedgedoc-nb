/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { codeBlock } from './share'

/** A markdown page that the graph on the canvas is a part of */
export interface Page {
  /** File name */
  name: string
  /** Everything up to and including the line end before the opening fence */
  before: string
  /** The original block, to write it back unchanged if nothing was edited */
  block: string
  /** The CNL text of the original block */
  text: string
  /** Everything from the closing fence's line end on */
  after: string
}

/** Finds the nodeBook blocks of a markdown text. Blocks inside other code blocks are only examples, so they don't count. */
export function findPages(name: string, markdown: string): Page[] {
  const pages: Page[] = []
  let open: { from: number; contentFrom: number; fence: string; isGraph: boolean } | undefined
  let offset = 0
  for (const line of markdown.split('\n')) {
    const end = offset + line.length
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*([^\r]*)\r?$/)
    if (!open && fence) {
      open = {
        from: offset,
        contentFrom: Math.min(end + 1, markdown.length),
        fence: fence[1],
        isGraph: /^nodebook(?:\s|$)/i.test(fence[2])
      }
    } else if (
      open &&
      fence &&
      fence[2].trim() === '' &&
      fence[1][0] === open.fence[0] &&
      fence[1].length >= open.fence.length
    ) {
      if (open.isGraph) {
        const blockEnd = line.endsWith('\r') ? end - 1 : end
        pages.push({
          name,
          before: markdown.slice(0, open.from),
          block: markdown.slice(open.from, blockEnd),
          text: markdown.slice(open.contentFrom, offset).replace(/\r\n/g, '\n'),
          after: markdown.slice(blockEnd)
        })
      }
      open = undefined
    }
    offset = end + 1
  }
  return pages
}

/** The whole page with the edited graph. Everything around the graph stays as it was. */
export function writePage(page: Page, text: string): string {
  if (text === page.text) return page.before + page.block + page.after
  const isWindows = page.block.includes('\r\n')
  const block = codeBlock(text).trimEnd()
  return page.before + (isWindows ? block.replace(/\n/g, '\r\n') : block) + page.after
}

/** A file name that works on all systems */
export function fileNameFor(title: string): string {
  const name = title
    .trim()
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/^\.+/, '')
    .slice(0, 60)
    .trim()
  return (name || 'nodebook') + '.md'
}

export function download(name: string, blob: Blob): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 10000)
}
