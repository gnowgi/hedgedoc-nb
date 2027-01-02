/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { cleanName } from './cnl-parser'
import type { MergedSchemas } from './schema-store'
import {
  attributeTypes as defaultAttributeTypes,
  relationTypes as defaultRelationTypes
} from './schemas'
import type { CnlOperation, CnlParseError } from './types'

/** Relations that say what kind of thing a node is. */
const KIND_RELATIONS = new Set(['is_a', 'instance_of', 'member_of'])
/** Roles that say nothing about the kind of a thing. */
const GENERIC_KINDS = new Set(['class', 'individual'])

type Fit = 'fits' | 'does not fit' | 'unknown'

/** Everything that can be reached from `start`, `start` included. */
function reach(start: Iterable<string>, next: Map<string, Set<string>>): Set<string> {
  const seen = new Set(start)
  for (const current of seen) {
    next.get(current)?.forEach((id) => seen.add(id))
  }
  return seen
}

function link(map: Map<string, Set<string>>, from: string, to: string): void {
  const targets = map.get(from) ?? new Set()
  targets.add(to)
  map.set(from, targets)
}

const sameKinds = (a: string[], b: string[]): boolean =>
  [...a].sort().join('|') === [...b].sort().join('|')

/**
 * Hints about attributes and relations that are used with the wrong kind of thing, such as the age of a triangle.
 *
 * - Only vocabulary that somebody wrote is checked. The domains of the built-in types are rough and would give
 *   misleading hints.
 * - "Doesn't fit" is said only if the vocabulary knows the kind of the thing. Otherwise the hint is a question:
 *   the writer may simply not have said yet what the thing is.
 * - Negated sentences are left out: "a triangle has no age" is a sensible thing to say.
 */
export function getDomainHints(
  operations: CnlOperation[],
  schemas: MergedSchemas
): CnlParseError[] {
  const names = new Map<string, string>()
  const roles = new Map<string, string>()
  const parents = new Map<string, Set<string>>()
  const vocabulary = new Set<string>()

  for (const type of schemas.nodeTypes) {
    if (GENERIC_KINDS.has(type.name)) continue
    const id = cleanName(type.name)
    vocabulary.add(id)
    for (const parent of type.parent_types) {
      if (!GENERIC_KINDS.has(parent)) link(parents, id, cleanName(parent))
    }
  }
  for (const op of operations) {
    if (op.type === 'addNode') {
      const { options, base_name, displayName } = op.payload as {
        options?: { role?: string }
        base_name?: string
        displayName?: string
      }
      if (!names.has(op.id))
        names.set(op.id, (displayName ?? base_name ?? op.id).replaceAll('*', ''))
      const role = options?.role
      if (role) {
        roles.set(op.id, role)
        if (!GENERIC_KINDS.has(role)) link(parents, op.id, cleanName(role))
      }
      // `**wild** Dog` is a dog
      if (base_name && cleanName(base_name) !== op.id) link(parents, op.id, cleanName(base_name))
    } else if (
      op.type === 'addRelation' &&
      !op.payload.negated &&
      KIND_RELATIONS.has(op.payload.name as string)
    ) {
      link(parents, op.payload.source as string, op.payload.target as string)
    }
  }

  const fit = (node: string, kinds: string[]): Fit => {
    const wanted = kinds.map(cleanName)
    const own = reach([node], parents)
    if (wanted.some((kind) => own.has(kind))) return 'fits'
    const known = [...own].filter((kind) => vocabulary.has(kind))
    // A physical thing may still turn out to be a person
    const wider = reach(wanted, parents)
    return known.length > 0 && !known.some((kind) => wider.has(kind)) ? 'does not fit' : 'unknown'
  }
  const wrong = new Set<string>()
  const questions = new Map<string, { reasons: Set<string>; kinds: string[] }>()
  const check = (
    node: string,
    kinds: string[],
    builtIn: string[] | undefined,
    sentence: string,
    use: string
  ): void => {
    if (kinds.length === 0 || kinds.some((kind) => GENERIC_KINDS.has(kind))) return
    if (builtIn && sameKinds(builtIn, kinds)) return
    const result = fit(node, kinds)
    const reason = `${use} ${kinds.join(' or ')}`
    if (result === 'does not fit') wrong.add(`${sentence}: ${reason}.`)
    if (result === 'unknown') {
      const question = questions.get(node) ?? { reasons: new Set(), kinds: [] }
      question.reasons.add(reason)
      question.kinds.push(kinds[0])
      questions.set(node, question)
    }
  }
  /** One question for each thing, which suggests the narrowest kind that was asked for. */
  const ask = (
    node: string,
    { reasons, kinds }: { reasons: Set<string>; kinds: string[] }
  ): string => {
    const narrowest = kinds.find((kind) => {
      const wider = reach([cleanName(kind)], parents)
      return kinds.every((other) => wider.has(cleanName(other)))
    })
    const [open, close] = roles.get(node) === 'class' ? '[]' : '()'
    const name = names.get(node) ?? node
    return `What is "${name}"? ${[...reasons].join(', ')}. You can write, for example: # ${name} ${open}${narrowest ?? kinds[0]}${close}`
  }

  for (const op of operations) {
    if (op.payload.negated) continue
    if (op.type === 'addAttribute') {
      const name = op.payload.name as string
      const type = schemas.attributeTypes.find((candidate) => candidate.name === name)
      if (!type) continue
      const builtIn = defaultAttributeTypes.find((candidate) => candidate.name === type.name)
      const node = op.payload.source as string
      check(
        node,
        type.domain,
        builtIn?.domain,
        `"${name}" doesn't fit "${names.get(node) ?? node}"`,
        `"${name}" is for`
      )
    } else if (op.type === 'addRelation') {
      const name = op.payload.name as string
      const type = schemas.relationTypes.find(
        (rt) => rt.name === name || rt.aliases?.includes(name)
      )
      if (!type) continue
      const builtIn = defaultRelationTypes.find((candidate) => candidate.name === type.name)
      const source = op.payload.source as string
      const target = op.payload.target as string
      const nameOf = (node: string) => names.get(node) ?? node
      check(
        source,
        type.domain,
        builtIn?.domain,
        `"${name}" can't start from "${nameOf(source)}"`,
        `"${name}" starts from`
      )
      check(
        target,
        type.range,
        builtIn?.range,
        `"${name}" can't point to "${nameOf(target)}"`,
        `"${name}" points to`
      )
    }
  }
  return [...wrong, ...[...questions].map(([node, question]) => ask(node, question))].map(
    (message) => ({ message })
  )
}
