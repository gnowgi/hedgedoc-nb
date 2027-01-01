/*
 * SPDX-FileCopyrightText: 2026 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { getOperationsFromCnl } from './cnl-parser'
import { operationsToGraph } from './operations-to-graph'
import type { CnlOperation } from './types'

/*
 * Turns graph edits ("connect these two nodes") into small edits of the CNL text.
 *
 * - Lines are always interpreted by asking the parser about them, so this file can't disagree with the parser.
 * - Lines that an edit does not concern are never rewritten.
 * - Every edit is verified: the new text is parsed and has to differ from the old graph by exactly the requested
 *   change. Otherwise the edit is refused and the text stays as it is.
 */

export interface RelationRef {
  source: string
  name: string
  target: string
  negated?: boolean
  /** Name of the morph that the relation belongs to. Omit it for the basic state. */
  morph?: string
}

export interface AttributeRef {
  node: string
  name: string
  value: string
  negated?: boolean
  /** Name of the morph that the attribute belongs to. Omit it for the basic state. */
  morph?: string
}

export type StructuralType = 'class' | 'individual' | 'Transition'

/** Nodes are referenced by id. Only `name` and `targetName` are names as the user typed them. */
export type CnlEdit =
  | { type: 'addNode'; name: string; nodeType?: StructuralType }
  | {
      type: 'addRelation'
      source: string
      name: string
      targetName: string
      morph?: string
      /** The amount, e.g. 6 in `<input> 6 CO2;` */
      weight?: number
    }
  /** Adds a state of a node ("## tadpole") */
  | { type: 'addMorph'; node: string; name: string }
  /** Deletes a state with everything that is said about it */
  | { type: 'deleteMorph'; node: string; name: string }
  | { type: 'addAttribute'; node: string; name: string; value: string; morph?: string }
  | { type: 'renameNode'; node: string; name: string; merge?: boolean }
  | { type: 'renameRelation'; relation: RelationRef; name: string }
  | { type: 'updateAttribute'; attribute: AttributeRef; name: string; value: string }
  | { type: 'setNodeType'; node: string; nodeType: StructuralType }
  | { type: 'deleteNode'; node: string }
  | { type: 'deleteRelation'; relation: RelationRef }
  | { type: 'deleteAttribute'; attribute: AttributeRef }

export type CnlEditFailure =
  /** The name is empty or has characters with a meaning in CNL. */
  | 'invalid-name'
  /** The thing to edit isn't in the text. */
  | 'not-found'
  /** The thing to add is already there, or another node has the new name (see `merge`). */
  | 'exists'
  /** A mind-map list has to become ordinary CNL lines first (see `convertMindMaps`). */
  | 'mind-map'
  /** The edit can't be written without changing something else. */
  | 'unsafe'

export type CnlEditResult =
  | {
      ok: true
      text: string
      /** The smallest single replacement that turns the old text into the new text, e.g. for an editor transaction. */
      change: { from: number; to: number; insert: string }
      /** Zero-based range of the new or changed lines in the new text. Empty if lines were only removed. */
      lines: { from: number; to: number }
    }
  | { ok: false; reason: CnlEditFailure }

export interface CnlEditOptions {
  /** Allow rewriting a mind-map list as ordinary CNL lines if the edit needs it. Ask the user before setting it. */
  convertMindMaps?: boolean
}

type Kind =
  | 'heading'
  | 'morph'
  | 'relation'
  | 'attribute'
  | 'description'
  | 'nodeQuery'
  | 'map-root'
  | 'map-item'
  | 'blank'
  | 'other'

interface Line {
  text: string
  kind: Kind
  /** The node that the line belongs to. For mind-map lines it's the node that the line names. */
  node?: string
  morph?: string
  ops: CnlOperation[]
  /** Mind-map lines only: index of the parent line */
  parent?: number
}

interface Payload {
  base_name: string
  source: string
  target: string
  name: string
  value: string
  negated?: boolean
  weight?: number
}

class EditError extends Error {
  constructor(public readonly reason: CnlEditFailure) {
    super(reason)
  }
}

const ITEM = /^(\s*)-\s+(.+)$/
const GRAPH_QUERY = /^\s*(?:\?-|(?:what|who|where|when|how)\s*(?:<|:))/i
const payloadOf = (op: CnlOperation): Payload => op.payload as unknown as Payload
const opsOf = (line: Line, type: CnlOperation['type']): Payload[] =>
  line.ops.filter((op) => op.type === type).map(payloadOf)
/** Parses a line as if it were written below a node. The id of that node is empty-like and never in the result. */
const parseBelowNode = (line: string): CnlOperation[] =>
  getOperationsFromCnl('# x\n' + line).slice(1)

function scan(text: string): Line[] {
  const lines: Line[] = []
  let node: string | undefined
  let morph: string | undefined
  let inDescription = false
  let mapStack: { index: number; indent: number }[] | undefined

  for (const line of text.split('\n')) {
    const index = lines.length
    const push = (kind: Kind, ops: CnlOperation[] = [], extra: Partial<Line> = {}) =>
      lines.push({ text: line, kind, node, morph, ops, ...extra })

    if (/^\s*#\s*[^#\s]/.test(line)) {
      const ops = getOperationsFromCnl(line)
      inDescription = false
      morph = undefined
      if (ops[0]?.source === 'mindmap') {
        node = undefined
        mapStack = [{ index, indent: -1 }]
        push('map-root', ops, { node: ops[0].id })
      } else {
        mapStack = undefined
        node = ops[0]?.id
        push('heading', ops)
      }
    } else if (mapStack && line.trim() !== '' && ITEM.test(line)) {
      const [, indentText, name] = line.match(ITEM)!
      while (mapStack.length > 1 && mapStack[mapStack.length - 1].indent >= indentText.length)
        mapStack.pop()
      const parent = mapStack[mapStack.length - 1].index
      push('map-item', [], { node: idOf(name.trim()), parent })
      mapStack.push({ index, indent: indentText.length })
    } else if (line.trim() === '' && !inDescription) {
      push('blank')
    } else if (node === undefined) {
      mapStack = undefined
      push('other')
    } else if (inDescription) {
      push('description')
      if (/^\s*```\s*$/.test(line)) inDescription = false
    } else if (/^\s*```description\s*$/.test(line)) {
      inDescription = true
      push('description')
    } else if (/^\s*##\s*[^#\s]/.test(line)) {
      morph = line.replace(/^\s*##\s*/, '').trim()
      push('morph')
    } else if (GRAPH_QUERY.test(line)) {
      push('other')
    } else {
      const ops = parseBelowNode(line)
      const has = (type: string) => ops.some((op) => op.type === type)
      push(
        has('addRelation')
          ? 'relation'
          : has('addAttribute')
            ? 'attribute'
            : has('addQuery')
              ? 'nodeQuery'
              : 'other',
        ops
      )
    }
  }
  return lines
}

/** The node id that the parser gives to a name. */
function idOf(name: string): string {
  return (
    getOperationsFromCnl('# x\n<r> ' + name + ';').find(
      (op) => op.type === 'addNode' && op.id !== 'x'
    )?.id ?? (/^x$/i.test(name) ? 'x' : '')
  )
}

/* ---------- checking names ---------- */

/** Accepts a name only if the parser reads exactly this name back, both as heading and as target of a relation. */
function checkNodeName(input: string): { name: string; id: string } {
  const name = input.trim()
  const asHeading = /[;\n\r]/.test(name) || name === '' ? [] : getOperationsFromCnl('# ' + name)
  const [first] = asHeading
  const asTarget = parseBelowNode('<r> ' + name + ';')
  const target = asTarget.find((op) => op.type === 'addRelation')
  if (
    asHeading.length !== 1 ||
    !first.id ||
    first.source === 'mindmap' ||
    payloadOf(first).base_name !== name ||
    (first.payload.options as { adjective: string | null; quantifier: string | null }).adjective ||
    (first.payload.options as { quantifier: string | null }).quantifier ||
    !target ||
    payloadOf(target).target !== first.id ||
    payloadOf(target).weight !== 1
  ) {
    throw new EditError('invalid-name')
  }
  return { name, id: first.id }
}

function checkRelationName(input: string): { name: string; parsedName: string } {
  const name = input.trim()
  const relations =
    /[<>;\n\r]/.test(name) || name === ''
      ? []
      : parseBelowNode(`<${name}> y;`).filter((op) => op.type === 'addRelation')
  if (relations.length !== 1) throw new EditError('invalid-name')
  return { name, parsedName: payloadOf(relations[0]).name }
}

function checkAttribute(
  nameInput: string,
  valueInput: string
): { text: string; name: string; value: string } {
  const name = nameInput.trim()
  const value = valueInput.trim()
  const text = `${name}: ${value};`
  const ops =
    /[;\n\r]/.test(name + value) || /[:{]/.test(name) || name === '' || value === ''
      ? []
      : parseBelowNode(text)
  if (ops.length !== 1 || ops[0].type !== 'addAttribute' || payloadOf(ops[0]).negated)
    throw new EditError('invalid-name')
  return { text, name: payloadOf(ops[0]).name, value: payloadOf(ops[0]).value }
}

/* ---------- comparing graphs ---------- */

interface Fact {
  kind: 'node' | 'morph' | 'description' | 'relation' | 'attribute' | 'graph'
  node?: string
  target?: string
  name?: string
  value?: string
  morph?: string
  negated?: boolean
  rest?: string
}

interface Facts {
  facts: Fact[]
  roles: Map<string, string>
}

function factsOf(text: string): Facts {
  const graph = operationsToGraph(getOperationsFromCnl(text))
  const morphNames = new Map(
    graph.nodes.flatMap((n) =>
      n.morphs.map((m, i) => [m.morph_id, i === 0 ? undefined : m.name] as const)
    )
  )
  const facts: Fact[] = []
  for (const n of graph.nodes) {
    facts.push({ kind: 'node', node: n.id })
    n.morphs.slice(1).forEach((m) => facts.push({ kind: 'morph', node: n.id, name: m.name }))
    if (n.description) facts.push({ kind: 'description', node: n.id, value: n.description })
  }
  for (const e of graph.edges) {
    facts.push({
      kind: 'relation',
      node: e.source_id,
      target: e.target_id,
      name: e.name,
      negated: e.negated ?? false,
      morph: morphNames.get(e.morph_ids[0]),
      rest: String(e.weight)
    })
  }
  for (const a of graph.attributes) {
    facts.push({
      kind: 'attribute',
      node: a.source_id,
      name: a.name,
      value: a.value,
      negated: a.negated ?? false,
      morph: morphNames.get(a.morph_ids[0]),
      rest: JSON.stringify([a.unit, a.adverb, a.modality, a.quantifier])
    })
  }
  facts.push({
    kind: 'graph',
    value: JSON.stringify([
      graph.description,
      graph.currency,
      graph.expressions.map((e) => e.expression)
    ])
  })
  return { facts, roles: new Map(graph.nodes.map((n) => [n.id, n.role])) }
}

const keyOf = (f: Fact): string =>
  JSON.stringify(
    [f.kind, f.node, f.target, f.name, f.value, f.morph, f.negated, f.rest].map((v) => v ?? null)
  )

function assertFacts(actual: Fact[], expected: Fact[]): void {
  const a = new Set(actual.map(keyOf))
  const b = new Set(expected.map(keyOf))
  if (a.size !== b.size || [...a].some((key) => !b.has(key))) throw new EditError('unsafe')
}

const isRelation = (fact: Fact, ref: RelationRef): boolean =>
  fact.kind === 'relation' &&
  fact.node === ref.source &&
  fact.target === ref.target &&
  fact.name === ref.name &&
  fact.negated === (ref.negated ?? false) &&
  fact.morph === ref.morph

const isAttribute = (fact: Fact, ref: AttributeRef): boolean =>
  fact.kind === 'attribute' &&
  fact.node === ref.node &&
  fact.name === ref.name &&
  fact.value === ref.value &&
  fact.negated === (ref.negated ?? false) &&
  fact.morph === ref.morph

/* ---------- editing lines ---------- */

/** Collects changes by line index of the scanned text and applies them together, so that indexes stay valid. */
class Draft {
  public readonly lines: Line[]
  private readonly replaced = new Map<number, string | null>()
  private readonly inserted = new Map<number, string[]>()
  private readonly appended: string[][] = []

  constructor(public readonly text: string) {
    this.lines = text === '' ? [] : scan(text)
  }

  current(index: number): string {
    return this.replaced.get(index) ?? this.lines[index].text
  }

  replace(index: number, text: string): void {
    this.replaced.set(index, text)
  }

  remove(index: number): void {
    this.replaced.set(index, null)
  }

  insertBefore(index: number, ...texts: string[]): void {
    this.inserted.set(index, [...(this.inserted.get(index) ?? []), ...texts])
  }

  /** Adds lines as a new paragraph at the end. */
  append(...texts: string[]): void {
    this.appended.push(texts)
  }

  /** Adds a fact below the heading of the node, or below a new heading if the node has none yet. */
  addBelow(node: string, morph: string | undefined, text: string): void {
    const start = this.lines.findIndex((l) =>
      morph === undefined
        ? l.kind === 'heading' && l.node === node
        : l.kind === 'morph' && l.node === node && l.morph === morph
    )
    if (start === -1) {
      if (morph !== undefined) throw new EditError('not-found')
      this.append(this.headingFor(node), text)
      return
    }
    let last = start
    for (let i = start + 1; i < this.lines.length; i++) {
      const { kind, morph: lineMorph } = this.lines[i]
      if (kind === 'heading' || kind === 'map-root' || lineMorph !== morph) break
      if (kind === 'relation' || kind === 'attribute') last = i
    }
    const indent = (last === start ? '' : this.lines[last].text.match(/^\s*/)?.[0]) ?? ''
    this.insertBefore(last + 1, indent + text)
  }

  /** A heading that repeats what is already known about a node. */
  headingFor(node: string): string {
    const known = operationsToGraph(getOperationsFromCnl(this.text)).nodes.find(
      (n) => n.id === node
    )
    if (!known) throw new EditError('not-found')
    const name = (known.adjective ? `**${known.adjective}** ` : '') + known.base_name
    return (
      `# ${name}` +
      (known.role === 'class' || known.role === 'Transition' ? ` [${known.role}]` : '')
    )
  }

  toString(): string {
    const result: string[] = []
    let removedBefore = false
    this.lines.forEach((line, index) => {
      result.push(...(this.inserted.get(index) ?? []))
      const text = this.replaced.has(index) ? this.replaced.get(index)! : line.text
      if (text === null) {
        removedBefore = true
        return
      }
      // Removing a paragraph shouldn't leave two blank lines, or a blank line at the start
      const isBlank = line.kind === 'blank' && index < this.lines.length - 1
      if (
        removedBefore &&
        isBlank &&
        (result.length === 0 || result[result.length - 1].trim() === '')
      )
        return
      removedBefore = false
      result.push(text)
    })
    result.push(...(this.inserted.get(this.lines.length) ?? []))
    for (const paragraph of this.appended) {
      let end = result.length
      while (end > 0 && result[end - 1].trim() === '') end--
      const tail = result.splice(end)
      if (end > 0) result.push('')
      result.push(...paragraph, ...(tail.length > 0 ? [''] : []))
    }
    return result.join('\n')
  }
}

/** Splits the trailing type bracket from a heading. */
function splitBracket(
  heading: string
): { before: string; open: string; tokens: string[]; close: string } | undefined {
  const match = heading.match(/^(.*?)\s*([[(])([^\])]*)([\])])\s*$/)
  return match
    ? {
        before: match[1],
        open: match[2],
        tokens: match[3]
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        close: match[4]
      }
    : undefined
}

const joinBracket = ({
  before,
  open,
  tokens,
  close
}: NonNullable<ReturnType<typeof splitBracket>>): string =>
  tokens.length === 0 ? before : `${before} ${open}${tokens.join(', ')}${close}`

/** Removes a class from the type bracket of a heading, without changing whether the node is a class. */
function removeTypeToken(draft: Draft, index: number, target: string): void {
  const bracket = splitBracket(draft.current(index))
  if (!bracket) throw new EditError('unsafe')
  bracket.tokens = bracket.tokens.filter((token) => idOf(token) !== target)
  if (bracket.tokens.length === 0 && bracket.open === '[') bracket.tokens = ['class']
  draft.replace(index, joinBracket(bracket))
}

const replaceAfter = (line: string, marker: string, from: string, to: string): string => {
  const index = line.indexOf(from, line.indexOf(marker) + marker.length)
  if (index === -1) throw new EditError('unsafe')
  return line.slice(0, index) + to + line.slice(index + from.length)
}

const childrenOf = (lines: Line[], index: number): number[] =>
  lines.flatMap((line, i) => (line.kind === 'map-item' && line.parent === index ? [i] : []))

const mapRootOf = (lines: Line[], index: number): number =>
  lines[index].kind === 'map-root' ? index : mapRootOf(lines, lines[index].parent!)

const mapRelation = (lines: Line[], index: number): string =>
  lines[mapRootOf(lines, index)].text.match(/<([^>]+)>\s*$/)![1].trim()

const mapName = (line: Line): string =>
  line.kind === 'map-root' ? payloadOf(line.ops[0]).base_name : line.text.match(ITEM)![2].trim()

/** Rewrites the mind-map lists that mention the node as headings with relations. */
function convertMindMaps(text: string, node: string): string {
  const draft = new Draft(text)
  const { lines } = draft
  const roots = new Set(
    lines.flatMap((l, i) =>
      l.kind.startsWith('map-') && l.node === node ? [mapRootOf(lines, i)] : []
    )
  )
  for (const root of roots) {
    const members = lines.flatMap((l, i) =>
      l.kind.startsWith('map-') && mapRootOf(lines, i) === root ? [i] : []
    )
    const relation = mapRelation(lines, root)
    const paragraphs = members
      .filter((i) => i === root || childrenOf(lines, i).length > 0)
      .map((i) => [
        `# ${mapName(lines[i])}${i === root ? '' : ' [class]'}`,
        ...childrenOf(lines, i).map((child) => `<${relation}> ${mapName(lines[child])};`)
      ])
    draft.insertBefore(root, ...paragraphs.flatMap((p, i) => (i === 0 ? p : ['', ...p])))
    for (let i = root; i <= members[members.length - 1]; i++) draft.remove(i)
  }
  const result = draft.toString()
  const before = factsOf(text)
  const after = factsOf(result)
  assertFacts(after.facts, before.facts)
  for (const [id, role] of before.roles)
    if (after.roles.get(id) !== role) throw new EditError('unsafe')
  return result
}

/** Nodes that are only mentioned as a target disappear with the last mention. Gives them a heading of their own. */
function keepNodes(original: string, edited: string, except?: string): string {
  const remaining = factsOf(edited).roles
  const source = new Draft(original)
  const lost = [...factsOf(original).roles.keys()].filter(
    (id) => id !== except && !remaining.has(id)
  )
  if (lost.length === 0) return edited
  const draft = new Draft(edited)
  for (const id of lost) draft.append(source.headingFor(id))
  return draft.toString()
}

/* ---------- the edits ---------- */

interface Outcome {
  text: string
  expected: Fact[]
  /** Roles that have to be different. All others have to stay, unless `rolesMayChange`. */
  roles?: Map<string, string>
  /** The first mention of a node decides its role. If that mention goes, then the next one decides. */
  rolesMayChange?: boolean
}

function apply(text: string, edit: CnlEdit): Outcome {
  const { facts, roles } = factsOf(text)
  const draft = new Draft(text)
  const { lines } = draft
  const requireNode = (id: string): void => {
    if (!roles.has(id)) throw new EditError('not-found')
  }

  switch (edit.type) {
    case 'addNode': {
      const { name, id } = checkNodeName(edit.name)
      if (roles.has(id)) throw new EditError('exists')
      const nodeType = edit.nodeType ?? 'class'
      draft.append(`# ${name} [${nodeType}]`)
      return {
        text: draft.toString(),
        expected: [...facts, { kind: 'node', node: id }],
        roles: new Map([[id, nodeType]])
      }
    }

    case 'addRelation': {
      requireNode(edit.source)
      const { name, parsedName } = checkRelationName(edit.name)
      const weight = edit.weight ?? 1
      if (!Number.isFinite(weight) || weight <= 0) throw new EditError('invalid-name')
      const existingTarget = roles.has(edit.targetName) ? edit.targetName : undefined
      const target = existingTarget
        ? {
            id: existingTarget,
            name: draft
              .headingFor(existingTarget)
              .replace(/^# /, '')
              .replace(/ \[[^\]]*\]$/, '')
          }
        : checkNodeName(edit.targetName)
      const ref = { source: edit.source, name: parsedName, target: target.id, morph: edit.morph }
      if (facts.some((fact) => isRelation(fact, ref))) throw new EditError('exists')

      const branch =
        edit.morph === undefined &&
        !lines.some((l) => l.kind === 'heading' && l.node === edit.source)
          ? lines.findIndex(
              (l, i) =>
                l.kind.startsWith('map-') &&
                l.node === edit.source &&
                mapRelation(lines, i) === name
            )
          : -1
      if (branch !== -1) {
        let last = branch
        for (
          let next = childrenOf(lines, last).pop();
          next !== undefined;
          next = childrenOf(lines, last).pop()
        )
          last = next
        const firstChild = childrenOf(lines, branch)[0]
        const own =
          lines[branch].kind === 'map-root' ? '' : lines[branch].text.match(ITEM)![1] + '  '
        const indent = firstChild === undefined ? own : lines[firstChild].text.match(ITEM)![1]
        draft.insertBefore(last + 1, `${indent}- ${target.name}`)
      } else {
        draft.addBelow(
          edit.source,
          edit.morph,
          `<${name}> ${weight === 1 ? '' : `${weight} `}${target.name};`
        )
      }
      return {
        text: draft.toString(),
        expected: [
          ...facts,
          { kind: 'node', node: target.id },
          {
            kind: 'relation',
            node: ref.source,
            target: ref.target,
            name: parsedName,
            negated: false,
            morph: ref.morph,
            rest: String(weight)
          }
        ],
        roles: roles.has(target.id) ? undefined : new Map([[target.id, 'class']]),
        rolesMayChange: parsedName !== name
      }
    }

    case 'addMorph': {
      requireNode(edit.node)
      const name = edit.name.trim()
      const [read] = factsOf(`# y\n## ${name}`).facts.filter((fact) => fact.kind === 'morph')
      if (name === '' || /[\n\r]/.test(name) || read?.name !== name)
        throw new EditError('invalid-name')
      const added: Fact = { kind: 'morph', node: edit.node, name }
      if (facts.some((fact) => keyOf(fact) === keyOf(added))) throw new EditError('exists')
      const start = lines.findIndex((l) => l.kind === 'heading' && l.node === edit.node)
      if (start === -1) {
        draft.append(draft.headingFor(edit.node), '', `## ${name}`)
      } else {
        let last = start
        for (
          let i = start + 1;
          i < lines.length && lines[i].kind !== 'heading' && lines[i].kind !== 'map-root';
          i++
        ) {
          if (lines[i].kind !== 'blank') last = i
        }
        draft.insertBefore(last + 1, '', `## ${name}`)
      }
      return { text: draft.toString(), expected: [...facts, added] }
    }

    case 'deleteMorph': {
      requireNode(edit.node)
      const isState = (fact: Fact) =>
        fact.kind === 'morph' && fact.node === edit.node && fact.name === edit.name
      if (!facts.some(isState)) throw new EditError('not-found')
      lines.forEach((line, i) => {
        const isOwn = line.node === edit.node && line.morph === edit.name
        if (isOwn && line.kind !== 'other' && line.kind !== 'blank') draft.remove(i)
      })
      return {
        text: keepNodes(text, draft.toString()),
        expected: facts.filter(
          (fact) => !isState(fact) && !(fact.node === edit.node && fact.morph === edit.name)
        ),
        rolesMayChange: true
      }
    }

    case 'addAttribute': {
      requireNode(edit.node)
      const attribute = checkAttribute(edit.name, edit.value)
      if (
        facts.some((fact) =>
          isAttribute(fact, { ...attribute, node: edit.node, morph: edit.morph })
        )
      )
        throw new EditError('exists')
      draft.addBelow(edit.node, edit.morph, attribute.text)
      const [added] = factsOf('# x\n' + attribute.text).facts.filter(
        (fact) => fact.kind === 'attribute'
      )
      return {
        text: draft.toString(),
        expected: [...facts, { ...added, node: edit.node, morph: edit.morph }]
      }
    }

    case 'renameNode': {
      requireNode(edit.node)
      const { name, id } = checkNodeName(edit.name)
      const isMerge = id !== edit.node && roles.has(id)
      if (isMerge && !edit.merge) throw new EditError('exists')
      // "**wild** Dog" is a node of its own. Its name has two parts, so it can't be renamed by a single name.
      if (
        lines.some(
          (l) =>
            l.kind === 'heading' &&
            l.node === edit.node &&
            idOf(payloadOf(l.ops[0]).base_name) !== edit.node
        )
      ) {
        throw new EditError('unsafe')
      }
      lines.forEach((line, i) => {
        if (line.kind === 'heading') {
          if (line.node === edit.node)
            draft.replace(
              i,
              replaceAfter(draft.current(i), '#', payloadOf(line.ops[0]).base_name, name)
            )
          const bracket = splitBracket(draft.current(i))
          if (bracket && opsOf(line, 'addRelation').some((r) => r.target === edit.node)) {
            bracket.tokens = bracket.tokens.map((token) =>
              idOf(token) === edit.node ? name : token
            )
            draft.replace(i, joinBracket(bracket))
          }
        } else if (line.kind === 'relation' && opsOf(line, 'addRelation')[0].target === edit.node) {
          draft.replace(
            i,
            replaceAfter(draft.current(i), '>', opsOf(line, 'addNode')[0].base_name, name)
          )
        } else if (line.kind === 'map-root' && line.node === edit.node) {
          draft.replace(i, replaceAfter(draft.current(i), '#', mapName(line), name))
        } else if (line.kind === 'map-item' && line.node === edit.node) {
          draft.replace(i, replaceAfter(draft.current(i), '-', mapName(line), name))
        } else if (line.kind === 'other' || line.kind === 'nodeQuery') {
          const query = draft
            .current(i)
            .match(
              /^(\s*(?:(?:what|who|where|when|how)\s+<[^>]+>|<(?:what|who|where|when|how)>)\s*)([^;]+?)(\s*;.*)$/i
            )
          if (query && idOf(query[2]) === edit.node) draft.replace(i, query[1] + name + query[3])
        }
      })
      const rename = (value: string | undefined) => (value === edit.node ? id : value)
      return {
        text: draft.toString(),
        expected: facts.map((fact) => ({
          ...fact,
          node: rename(fact.node),
          target: rename(fact.target)
        })),
        roles: isMerge || id === edit.node ? undefined : new Map([[id, roles.get(edit.node)!]]),
        rolesMayChange: isMerge
      }
    }

    case 'renameRelation': {
      const { name, parsedName } = checkRelationName(edit.name)
      const ref = edit.relation
      if (!facts.some((fact) => isRelation(fact, ref))) throw new EditError('not-found')
      if (
        parsedName !== ref.name &&
        facts.some((fact) => isRelation(fact, { ...ref, name: parsedName }))
      )
        throw new EditError('exists')
      forRelation(lines, ref, {
        line: (i) =>
          draft.replace(
            i,
            draft.current(i).replace(/<[^>]+>/, () => `<${name}>`)
          ),
        heading: (i) => {
          const target = splitBracket(draft.current(i))?.tokens.find(
            (token) => idOf(token) === ref.target
          )
          removeTypeToken(draft, i, ref.target)
          draft.addBelow(ref.source, undefined, `<${name}> ${target};`)
        },
        map: () => {
          throw new EditError('mind-map')
        }
      })
      return {
        text: draft.toString(),
        expected: facts.map((fact) =>
          isRelation(fact, ref) ? { ...fact, name: parsedName } : fact
        ),
        rolesMayChange: true
      }
    }

    case 'updateAttribute': {
      const ref = edit.attribute
      if (!facts.some((fact) => isAttribute(fact, ref))) throw new EditError('not-found')
      const attribute = checkAttribute(edit.name, edit.value)
      const isSame = attribute.name === ref.name && attribute.value === ref.value
      if (!isSame && facts.some((fact) => isAttribute(fact, { ...ref, ...attribute })))
        throw new EditError('exists')
      forAttribute(lines, ref, (i) => {
        const match = draft
          .current(i)
          .match(
            /^(\s*(?:!\s*)?(?:has\s+)?)([^:{]+?)((?:\s*\{\w+\})?\s*:\s*)([^;]*?)(\s*(?:;.*)?)$/
          )
        if (!match) throw new EditError('unsafe')
        draft.replace(i, match[1] + edit.name.trim() + match[3] + edit.value.trim() + match[5])
      })
      const [updated] = factsOf('# x\n' + attribute.text).facts.filter(
        (fact) => fact.kind === 'attribute'
      )
      return {
        text: draft.toString(),
        expected: facts.map((fact) =>
          isAttribute(fact, ref)
            ? { ...updated, node: fact.node, morph: fact.morph, negated: fact.negated }
            : fact
        )
      }
    }

    case 'setNodeType': {
      requireNode(edit.node)
      const write = (heading: string): string => {
        const bracket = splitBracket(heading) ?? {
          before: heading.trimEnd(),
          open: '[',
          tokens: [],
          close: ']'
        }
        const isStructural = (token: string) => getOperationsFromCnl(`# x [${token}]`).length === 1
        bracket.tokens = [edit.nodeType, ...bracket.tokens.filter((token) => !isStructural(token))]
        return joinBracket(bracket)
      }
      const first = lines.findIndex((l) => l.kind === 'heading' && l.node === edit.node)
      if (first !== -1) draft.replace(first, write(draft.current(first)))
      if (factsOf(draft.toString()).roles.get(edit.node) !== edit.nodeType) {
        // An earlier mention decides the type, so the node has to be introduced before it
        const start = lines.findIndex((l) => l.kind === 'heading' || l.kind === 'map-root')
        draft.insertBefore(
          start,
          write(draft.headingFor(edit.node).replace(/ \[[^\]]*\]$/, '')),
          ''
        )
      }
      return {
        text: draft.toString(),
        expected: facts,
        roles: new Map([[edit.node, edit.nodeType]])
      }
    }

    case 'deleteNode': {
      requireNode(edit.node)
      lines.forEach((line, i) => {
        if (line.kind.startsWith('map-')) {
          if (line.node !== edit.node) return
          if (line.kind === 'map-root' || childrenOf(lines, i).length > 0)
            throw new EditError('mind-map')
          draft.remove(i)
        } else if (line.node === edit.node) {
          if (line.kind !== 'other' && line.kind !== 'blank') draft.remove(i)
        } else if (line.kind === 'relation' && opsOf(line, 'addRelation')[0].target === edit.node) {
          draft.remove(i)
        } else if (
          line.kind === 'heading' &&
          opsOf(line, 'addRelation').some((r) => r.target === edit.node)
        ) {
          removeTypeToken(draft, i, edit.node)
        }
      })
      return {
        text: keepNodes(text, draft.toString(), edit.node),
        expected: facts.filter((fact) => fact.node !== edit.node && fact.target !== edit.node),
        rolesMayChange: true
      }
    }

    case 'deleteRelation': {
      const ref = edit.relation
      if (!facts.some((fact) => isRelation(fact, ref))) throw new EditError('not-found')
      forRelation(lines, ref, {
        line: (i) => draft.remove(i),
        heading: (i) => removeTypeToken(draft, i, ref.target),
        map: (i) => {
          if (childrenOf(lines, i).length > 0) throw new EditError('mind-map')
          draft.remove(i)
        }
      })
      return {
        text: keepNodes(text, draft.toString()),
        expected: facts.filter((fact) => !isRelation(fact, ref)),
        rolesMayChange: true
      }
    }

    case 'deleteAttribute': {
      const ref = edit.attribute
      if (!facts.some((fact) => isAttribute(fact, ref))) throw new EditError('not-found')
      forAttribute(lines, ref, (i) => draft.remove(i))
      return { text: draft.toString(), expected: facts.filter((fact) => !isAttribute(fact, ref)) }
    }
  }
}

/** Visits every place where a relation is written. */
function forRelation(
  lines: Line[],
  ref: RelationRef,
  visit: {
    line: (index: number) => void
    heading: (index: number) => void
    map: (index: number) => void
  }
): void {
  const matches = (r: Payload) =>
    r.target === ref.target &&
    r.name === ref.name &&
    (r.negated ?? false) === (ref.negated ?? false)
  lines.forEach((line, i) => {
    if (line.kind === 'relation' && line.node === ref.source && line.morph === ref.morph) {
      if (opsOf(line, 'addRelation').some(matches)) visit.line(i)
    } else if (ref.morph === undefined && line.kind === 'heading' && line.node === ref.source) {
      if (opsOf(line, 'addRelation').some(matches)) visit.heading(i)
    } else if (
      ref.morph === undefined &&
      !ref.negated &&
      line.kind === 'map-item' &&
      line.node === ref.target
    ) {
      if (lines[line.parent!].node === ref.source && mapRelation(lines, i) === ref.name)
        visit.map(i)
    }
  })
}

/** Visits every line where an attribute is written. */
function forAttribute(lines: Line[], ref: AttributeRef, visit: (index: number) => void): void {
  lines.forEach((line, i) => {
    if (line.kind !== 'attribute' || line.node !== ref.node || line.morph !== ref.morph) return
    const [a] = opsOf(line, 'addAttribute')
    if (
      a.name === ref.name &&
      a.value === ref.value &&
      (a.negated ?? false) === (ref.negated ?? false)
    )
      visit(i)
  })
}

function describeChange(before: string, after: string): Extract<CnlEditResult, { ok: true }> {
  let from = 0
  while (from < before.length && from < after.length && before[from] === after[from]) from++
  let end = 0
  while (
    end < before.length - from &&
    end < after.length - from &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  )
    end++

  const a = before.split('\n')
  const b = after.split('\n')
  let first = 0
  while (first < a.length && first < b.length && a[first] === b[first]) first++
  let last = 0
  while (
    last < a.length - first &&
    last < b.length - first &&
    a[a.length - 1 - last] === b[b.length - 1 - last]
  )
    last++
  return {
    ok: true,
    text: after,
    change: { from, to: before.length - end, insert: after.slice(from, after.length - end) },
    lines: { from: first, to: b.length - last }
  }
}

/**
 * Applies a graph edit to CNL text (the content of a nodeBook block).
 *
 * @param text The CNL text
 * @param edit What to change in the graph
 * @param options see {@link CnlEditOptions}
 * @return the new text, or the reason why the edit isn't possible. The given text is never partly edited.
 */
export function editCnl(text: string, edit: CnlEdit, options: CnlEditOptions = {}): CnlEditResult {
  // The parser only knows "\n". Files from Windows are edited with "\n" and get their line ends back.
  if (text.includes('\r\n') && !/(?:^|[^\r])\n/.test(text)) {
    const result = editCnl(text.replace(/\r\n/g, '\n'), edit, options)
    return result.ok ? describeChange(text, result.text.replace(/\n/g, '\r\n')) : result
  }
  try {
    const before = factsOf(text)
    const outcome = apply(text, edit)
    const after = factsOf(outcome.text)
    assertFacts(after.facts, outcome.expected)
    for (const [id, role] of after.roles) {
      const expected = outcome.roles?.get(id) ?? before.roles.get(id)
      if (!outcome.rolesMayChange && role !== expected) throw new EditError('unsafe')
    }
    return describeChange(text, outcome.text)
  } catch (error) {
    if (!(error instanceof EditError)) throw error
    if (error.reason === 'mind-map' && options.convertMindMaps) {
      const node =
        edit.type === 'deleteNode'
          ? edit.node
          : 'relation' in edit
            ? edit.relation.target
            : undefined
      if (node !== undefined) {
        try {
          const converted = convertMindMaps(text, node)
          const result = editCnl(converted, edit)
          return result.ok ? describeChange(text, result.text) : result
        } catch (conversionError) {
          if (conversionError instanceof EditError)
            return { ok: false, reason: conversionError.reason }
          throw conversionError
        }
      }
    }
    return { ok: false, reason: error.reason }
  }
}

/**
 * Finds the lines that say something about a node, e.g. to show them next to the canvas.
 *
 * @param text The CNL text
 * @param node The id of the node
 * @return zero-based line numbers: the lines below its headings, and the lines elsewhere that mention it
 */
export function getLinesOfNode(text: string, node: string): { own: number[]; mentions: number[] } {
  const own: number[] = []
  const mentions: number[] = []
  scan(text).forEach((line, i) => {
    if (line.node === node && line.kind !== 'blank' && line.kind !== 'other') own.push(i)
    else if (opsOf(line, 'addRelation').some((r) => r.target === node)) mentions.push(i)
  })
  return { own, mentions }
}

/** Finds the lines of the source that mention the target, if possible only those with this relation. */
export function getLinesOfRelation(text: string, edge: { source_id: string; target_id: string; name: string }): number[] {
  const own = new Set(getLinesOfNode(text, edge.source_id).own)
  const between = getLinesOfNode(text, edge.target_id).mentions.filter((l) => own.has(l))
  const lines = text.split('\n')
  const exact = between.filter((l) => lines[l].includes(`<${edge.name}>`))
  return exact.length > 0 ? exact : between
}

/** Finds the lines that nodeBook can't read. They are kept in every edit, but aren't visible in the graph. */
export function getUnreadLines(text: string): number[] {
  return scan(text).flatMap((line, i) => {
    const isSetting = /^\s*(?:currency|expression)\s*:/i.test(line.text)
    return line.kind === 'other' &&
      !GRAPH_QUERY.test(line.text) &&
      !isSetting &&
      getOperationsFromCnl(line.text).length === 0
      ? [i]
      : []
  })
}
