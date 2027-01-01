/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
/** Servers refuse longer addresses. They allow 16 KB for the address together with the cookies. */
const MAX_ADDRESS_LENGTH = 12000

/** The CNL text as a code block for HedgeDoc, Discourse, Logseq, Obsidian and other markdown pages */
export function codeBlock(text: string): string {
  // The fence has to be longer than every fence inside, for example around a description
  const inner = Math.max(2, ...[...text.matchAll(/^\s*(`{3,})/gm)].map((match) => match[1].length))
  const fence = '`'.repeat(inner + 1)
  return `${fence}nodeBook\n${text.trimEnd()}\n${fence}\n`
}

export function pageContent(title: string, text: string): string {
  return `# ${title.trim()}\n\n${codeBlock(text)}`
}

/**
 * The address that makes a new page with this content, in the name of whoever is logged in there.
 *
 * @return undefined if the content is too long for an address
 */
export function newPageAddress(site: string, content: string): string | undefined {
  const address = `${site.replace(/\/+$/, '')}/new?content=${encodeURIComponent(content)}`
  return address.length <= MAX_ADDRESS_LENGTH ? address : undefined
}

/** Reads the graph out of an address like /canvas#text=…, which the "Open in canvas" button of a page makes. */
export function textFromHash(hash: string): string | undefined {
  const encoded = /^#text=(.+)$/.exec(hash)?.[1]
  if (!encoded) return undefined
  try {
    return decodeURIComponent(encoded).trim() + '\n'
  } catch {
    return undefined
  }
}
