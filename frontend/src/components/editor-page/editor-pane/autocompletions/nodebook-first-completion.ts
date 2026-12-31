/*
 * SPDX-FileCopyrightText: 2026 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { codeFenceRegex } from './basic-completion'
import type { CompletionContext, CompletionResult, CompletionSource } from '@codemirror/autocomplete'

const NODEBOOK_FENCE = '```nodeBook'

/**
 * Checks if the line of the cursor is inside a code fence that was opened above it.
 */
const isInsideOpenFence = (context: CompletionContext): boolean => {
  const textAbove = context.state.sliceDoc(0, context.state.doc.lineAt(context.pos).from)
  const fences = textAbove.match(/^[ \t]*```/gm)
  return fences !== null && fences.length % 2 === 1
}

/**
 * Wraps a {@link CompletionSource} so that starting a code fence only suggests nodeBook blocks.
 * The other languages are suggested as soon as the user types a language name that isn't nodeBook, e.g. "```mer".
 * Nothing is suggested for backticks that close a code fence.
 *
 * @param source The completion source to wrap
 * @return The wrapped completion source
 */
export const nodeBookFirstCompletion = (
  source: CompletionSource
): ((context: CompletionContext) => Promise<CompletionResult | null>) => {
  return async (context) => {
    const fence = context.matchBefore(codeFenceRegex)
    if (!fence) {
      return source(context)
    }
    if (isInsideOpenFence(context)) {
      return null
    }
    const result = await source(context)
    if (!result || !NODEBOOK_FENCE.toLowerCase().startsWith(fence.text.trim().toLowerCase())) {
      return result
    }
    const options = result.options.filter((option) => option.label.startsWith(NODEBOOK_FENCE))
    return options.length > 0 ? { ...result, options } : null
  }
}
