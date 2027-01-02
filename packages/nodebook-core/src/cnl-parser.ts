/*
 * SPDX-FileCopyrightText: 2025 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { CnlOperation } from './types'

// Trailing bracket group: [..] (square) OR (..) (round). Group 5 = square content, group 6 = round content.
const HEADING_REGEX = /^\s*(#+)\s*(?:\*([^*]+)\*\s+)?(?:\*\*(.+?)\*\*\s*)?(.+?)(?:\s*(?:\[(.+?)\]|\((.+?)\)))?$/
const SIMPLE_HEADING_REGEX = /^\s*(#+)\s*(.+?)$/
// Optional leading `!` marks a negated relation: `!<has> external ear;` asserts
// the relation does NOT hold. Group 1 = negation marker, 2 = relation name, 3 = targets.
const RELATION_REGEX = /^\s*(!\s*)?<(.+?)>\s*([^;\n]*?)(?:;|$)/gm
const DESCRIPTION_REGEX = /```description\n([\s\S]*?)\n```/
const GRAPH_DESCRIPTION_REGEX = /```graph-description\n([\s\S]*?)\n```/
const MINDMAP_HEADING_REGEX = /^\s*#\s*([^#\s].*?)\s+<([^>]+)>\s*$/
const MINDMAP_ITEM_REGEX = /^(\s*)-\s+(.+)$/
const CURRENCY_REGEX = /^\s*currency\s*:\s*([^;\n]+?)\s*;?\s*$/im
const EXPRESSION_REGEX = /^\s*expression\s*:\s*(.+?)\s*;?\s*$/m
const QUERY_REGEX = /^\s*\?-\s*(.+?)\s*\.?\s*$/

// CNL-native query patterns (Wh-words: what, who, where, when, how)
const WH = '(?:what|who|where|when|how)'
const CNL_QUERY_TARGET_REGEX = new RegExp(`^\\s*<(.+?)>\\s*${WH}\\s*;`, 'i') // <rel> what;     (node-scoped: what is this node <rel> to?)
const CNL_QUERY_SOURCE_REGEX = new RegExp(`^\\s*${WH}\\s+<(.+?)>\\s*([^;\\n]*?);`, 'i') // who <rel> Target; (graph-level: who <rel> Target?)
const CNL_QUERY_RELATION_REGEX = new RegExp(`^\\s*<(${WH})>\\s*([^;\\n]*?)\\s*;`, 'i') // <how> Target;   (node-scoped: how does this node relate to Target?)
const CNL_QUERY_ATTR_REGEX = new RegExp(`^\\s*${WH}\\s*:\\s*([^;\\n]+?)\\s*;`, 'i') // what: value;    (what attribute has this value?)
const CNL_QUERY_VALUE_REGEX = new RegExp(`^\\s*(?:has\\s+)?([^?<:;\\n]+?)\\s*:\\s*${WH}\\s*;`, 'i') // attr: what;  (what is the value of this attr?)

/** Escape a string for use as a Prolog atom (single-quoted). */
function prologAtom(s: string): string {
  const escaped = s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  return `'${escaped}'`
}

/** Maps relation aliases to their canonical Petri net equivalents. */
const RELATION_ALIAS_MAP: Record<string, string> = {
  // Accounting
  debit: 'has post_state',
  credit: 'has prior_state',
  // General
  input: 'has prior_state',
  output: 'has post_state',
  in: 'has prior_state',
  out: 'has post_state',
  // Mathematics
  lhs: 'has prior_state',
  rhs: 'has post_state',
  // Chemistry
  reactant: 'has prior_state',
  product: 'has post_state',
  // Systems theory
  'in-flow': 'has prior_state',
  'out-flow': 'has post_state'
}

/**
 * Other ways to write the standard relations. Upper or lower case, and a space or an underscore, make no difference.
 * A plain "is" is left out on purpose: "Sky is Blue" doesn't say that the sky is a kind of blue.
 */
const STANDARD_RELATIONS: Record<string, string> = {
  'is a': 'is_a',
  'is an': 'is_a',
  are: 'is_a',
  'type of': 'is_a',
  'is type of': 'is_a',
  'is a type of': 'is_a',
  'part of': 'part_of',
  'is part of': 'part_of',
  'member of': 'member_of',
  'is member of': 'member_of',
  'is a member of': 'member_of',
  'instance of': 'instance_of',
  'is instance of': 'instance_of',
  'is an instance of': 'instance_of'
}

/** The name under which nodeBook stores and reasons with a relation, e.g. "is a type of" → "is_a". */
export function canonicalRelationName(name: string): string {
  const trimmed = name.trim()
  const key = trimmed.toLowerCase()
  const standardKey = key.replace(/[\s_]+/g, ' ')
  if (Object.hasOwn(RELATION_ALIAS_MAP, key)) return RELATION_ALIAS_MAP[key]
  return Object.hasOwn(STANDARD_RELATIONS, standardKey) ? STANDARD_RELATIONS[standardKey] : trimmed
}

const UNDERSCORED_STANDARD_NAMES = new Set([
  ...Object.values(STANDARD_RELATIONS),
  'has_part',
  'has_member',
  'has_instance'
])

/** How a relation is shown to people: "is a" instead of `is_a`. Names that people made up stay as they are. */
export function relationLabel(name: string): string {
  return UNDERSCORED_STANDARD_NAMES.has(name) ? name.replaceAll('_', ' ') : name
}

/** Like canonicalRelationName, and understands the earlier names for the inverse of `is_a` in questions. */
function queriedRelationName(name: string): string {
  return /^\s*(?:has[\s_]subtype|is a parent type of)\s*$/i.test(name) ? 'includes' : canonicalRelationName(name)
}

/** Synonyms of a standard relation share an id, so that writing the same fact twice gives one edge. */
function relationIdPart(name: string): string {
  const canonical = canonicalRelationName(name)
  const isStandard = Object.values(STANDARD_RELATIONS).includes(canonical)
  return (isStandard ? canonical : name).toLowerCase().replace(/\s+/g, '_')
}

/** Maps role synonyms to their canonical form. */
const ROLE_SYNONYM_MAP: Record<string, string> = {
  class: 'class',
  concept: 'class',
  type: 'class',
  universal: 'class',
  'common noun': 'class',
  individual: 'individual',
  particular: 'individual',
  token: 'individual',
  member: 'individual',
  'proper noun': 'individual',
  transition: 'Transition',
  transaction: 'Transaction',
  function: 'Function'
}

function normalizeRole(role: string): string {
  return ROLE_SYNONYM_MAP[role.toLowerCase()] ?? role
}

// Reserved structural type names. When these appear inside [..] or (..) on a
// heading, they set the node's role tag but do NOT generate an implicit
// is_a / member_of edge. Anything else in the brackets is treated as a class
// the node belongs to, and an edge is emitted. This keeps every legacy use
// of [class], [individual], [Transition] backward-compatible.
const RESERVED_STRUCTURAL_TYPES = new Set<string>(Object.keys(ROLE_SYNONYM_MAP))

interface NodeBlock {
  heading: string
  content: string[]
  morphs: Array<{ name: string; content: string[] }>
}

/**
 * Browser-compatible FNV-1a hash (replaces Node.js crypto.createHash('sha1'))
 */
function fnv1aHash(str: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0').slice(0, 6)
}

/**
 * Deterministic morph ID generation (replaces Date.now())
 */
let morphCounter = 0
function generateMorphId(nodeId: string, morphName: string): string {
  morphCounter++
  return `${nodeId}_morph_${morphName.toLowerCase().replace(/\s+/g, '_')}_${morphCounter}`
}

/**
 * Reset morph counter (call before each parse)
 */
function resetMorphCounter(): void {
  morphCounter = 0
}

/** Words that are the same in singular and plural form. */
const INVARIANT_WORDS = new Set([
  'species',
  'series',
  'means',
  'news',
  'sheep',
  'fish',
  'deer',
  'moose',
  'aircraft',
  'mathematics',
  'physics',
  'economics',
  'politics',
  'ethics',
  'linguistics',
  'thermodynamics',
  'genetics'
])

/**
 * Basic English singularization for node ID normalization.
 * Converts common plural forms to singular so that 'humans' and 'human'
 * resolve to the same node ID. Applied per-word.
 */
function singularize(word: string): string {
  if (word.length <= 2) return word
  if (INVARIANT_WORDS.has(word)) return word
  // Don't singularize words ending in 'ss' (glass, mass, class, process)
  if (word.endsWith('ss')) return word
  // Don't singularize words ending in 'us' (status, genus, campus, bus)
  if (word.endsWith('us')) return word
  // Don't singularize words ending in 'is' (analysis, basis)
  if (word.endsWith('is')) return word
  // ies → y for longer words (cities → city, categories → category)
  // Short words fall through to -s rule: pies → pie, dies → die
  if (word.endsWith('ies') && word.length >= 6) return word.slice(0, -3) + 'y'
  // ves → f (wolves → wolf, leaves → leaf)
  if (word.endsWith('ves') && word.length >= 6) return word.slice(0, -3) + 'f'
  // shes, ches, xes, zes, ses → remove 'es' (dishes → dish, boxes → box, processes → process)
  if (/(?:sh|ch|x|z|s)es$/.test(word)) return word.slice(0, -2)
  // Standard plural: remove trailing 's' (humans → human, mammals → mammal)
  if (word.endsWith('s')) return word.slice(0, -1)
  return word
}

/**
 * For a bilingual name such as `Water/पानी`, return only the Latin-script part, so that it
 * identifies the same node as plain `Water`. Applies only when the text after the first slash
 * has letters but no Latin letters or ASCII digits; names like `TCP/IP` are returned unchanged.
 */
export function stripTranslation(name: string): string {
  const slash = name.indexOf('/')
  if (slash === -1) return name
  const primary = name.slice(0, slash)
  const translation = name.slice(slash + 1)
  const isTranslation = /\p{L}/u.test(translation) && !/[\p{Script=Latin}0-9]/u.test(translation)
  return isTranslation && /\p{Script=Latin}/u.test(primary) ? primary : name
}

/**
 * Generate a clean node ID from a display name.
 * Normalizes case, removes special chars, and singularizes each word
 * so that 'human', 'Human', 'humans', 'Humans' all produce the same ID.
 *
 * Letters, combining marks and digits of every script are kept. Marks (\p{M}) matter:
 * without them Devanagari vowel signs are lost and 'पानी' becomes 'पन'. NFKC makes
 * different encodings of the same text equal (composed/decomposed, 'H₂O'/'H2O').
 */
export function cleanName(name: string): string {
  return stripTranslation(name.normalize('NFKC'))
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
    .split(/\s+/)
    .map(singularize)
    .join('_')
}

interface ParsedBlock {
  type: 'mindmap' | 'cnl'
  lines: string[]
}

/**
 * Pre-scan CNL text to separate mindmap blocks from regular CNL blocks.
 * A mindmap block starts with a line matching MINDMAP_HEADING_REGEX and
 * continues while subsequent non-empty lines match MINDMAP_ITEM_REGEX.
 */
function parseAllBlocks(cnlText: string): ParsedBlock[] {
  const lines = cnlText.split('\n')
  const blocks: ParsedBlock[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]

    if (MINDMAP_HEADING_REGEX.test(line)) {
      const mindmapLines: string[] = [line]
      i++
      while (i < lines.length) {
        const nextLine = lines[i]
        if (nextLine.trim() === '') {
          // skip blank lines within mindmap block
          i++
          continue
        }
        if (MINDMAP_ITEM_REGEX.test(nextLine)) {
          mindmapLines.push(nextLine)
          i++
        } else {
          break
        }
      }
      blocks.push({ type: 'mindmap', lines: mindmapLines })
    } else {
      // Collect regular CNL lines until we hit a mindmap heading
      const cnlLines: string[] = [line]
      i++
      while (i < lines.length && !MINDMAP_HEADING_REGEX.test(lines[i])) {
        cnlLines.push(lines[i])
        i++
      }
      blocks.push({ type: 'cnl', lines: cnlLines })
    }
  }

  return blocks
}

/**
 * Parse a mindmap block (# Root <relation> + indented list items) into operations.
 */
function parseMindmapBlock(lines: string[]): CnlOperation[] {
  const ops: CnlOperation[] = []

  // First line is the heading: # Topic <relation>
  const headingMatch = lines[0].match(MINDMAP_HEADING_REGEX)
  if (!headingMatch) return ops

  const rootName = headingMatch[1].trim()
  const relationLabel = canonicalRelationName(headingMatch[2])
  const rootId = cleanName(rootName)

  ops.push({
    type: 'addNode',
    payload: {
      base_name: rootName,
      displayName: rootName,
      options: {
        id: rootId,
        role: 'individual',
        parent_types: [],
        adjective: null
      }
    },
    id: rootId,
    source: 'mindmap'
  })

  // Stack tracks parent context: [{id, indent}]
  const stack: Array<{ id: string; indent: number }> = [{ id: rootId, indent: -1 }]

  for (let i = 1; i < lines.length; i++) {
    const itemMatch = lines[i].match(MINDMAP_ITEM_REGEX)
    if (!itemMatch) continue

    const indentStr = itemMatch[1]
    const indent = indentStr.length
    const itemName = itemMatch[2].trim()
    const itemId = cleanName(itemName)

    // Pop stack until top has indent strictly less than current
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
      stack.pop()
    }

    const parentId = stack[stack.length - 1].id
    const relId = `rel_${parentId}_${cleanName(relationLabel)}_${itemId}`

    ops.push({
      type: 'addNode',
      payload: {
        base_name: itemName,
        displayName: itemName,
        role: 'class',
        options: { adjective: null }
      },
      id: itemId,
      source: 'mindmap'
    })

    ops.push({
      type: 'addRelation',
      payload: { source: parentId, target: itemId, name: relationLabel },
      id: relId,
      source: 'mindmap'
    })

    stack.push({ id: itemId, indent })
  }

  return ops
}

/**
 * Build a structural tree from CNL text.
 * Main nodes are # headings, morphs are ## headings under a node.
 */
function buildStructuralTree(cnlText: string): NodeBlock[] {
  const tree: NodeBlock[] = []
  let currentNodeBlock: NodeBlock | null = null
  const lines = cnlText.split('\n')

  for (const line of lines) {
    if (!line.trim()) continue

    const morphHeadingMatch = line.match(/^\s*(##)\s*([^#\s].*)$/)
    const mainHeadingMatch = line.match(/^\s*(#)\s*([^#\s].*)$/)

    if (morphHeadingMatch && !line.match(/^\s*###/) && currentNodeBlock) {
      const morphName = morphHeadingMatch[2].trim()
      currentNodeBlock.morphs.push({ name: morphName, content: [] })
    } else if (mainHeadingMatch && !line.match(/^\s*##/)) {
      currentNodeBlock = { heading: line.trim(), content: [], morphs: [] }
      tree.push(currentNodeBlock)
    } else if (currentNodeBlock) {
      if (currentNodeBlock.morphs.length > 0) {
        currentNodeBlock.morphs[currentNodeBlock.morphs.length - 1].content.push(line)
      } else {
        currentNodeBlock.content.push(line)
      }
    }
  }
  return tree
}

/**
 * Process a node heading to extract id, type, adjective, base name, and any
 * implicit class-membership edges encoded in the bracketed type.
 *
 *   # Dog [Animal]          → role=class, edge:  Dog <is_a> Animal
 *   # Dog [Animal, Mammal]  → role=class, edges: Dog <is_a> Animal, <is_a> Mammal
 *   # Newton (Person)       → role=individual, edge: Newton <member_of> Person
 *   # Frog [class]          → role=class, no edge (reserved structural keyword)
 *   # Synthesis [Transition]→ role=transition, no edge (reserved)
 */
function processNodeHeading(heading: string): {
  id: string
  type: string
  payload: Record<string, unknown>
  extraOps: CnlOperation[]
} {
  let adjective: string | null = null
  let baseName: string | null = null
  let displayName: string | null = null
  let nodeType: string | null = null
  let quantifier: string | null = null
  let bracketStyle: 'square' | 'round' | null = null
  let bracketContent: string | null = null

  let match = heading.match(HEADING_REGEX)
  if (match) {
    quantifier = match[2] ?? null
    adjective = match[3] ?? null
    baseName = match[4]
    if (match[5] !== undefined) {
      bracketStyle = 'square'
      bracketContent = match[5]
    } else if (match[6] !== undefined) {
      bracketStyle = 'round'
      bracketContent = match[6]
    }
    displayName = adjective && baseName ? `**${adjective}** ${baseName}` : baseName
  } else {
    match = heading.match(SIMPLE_HEADING_REGEX)
    if (match) {
      baseName = match[2].trim()
      displayName = baseName
      adjective = null
    }
  }

  if (!baseName) {
    baseName = heading.replace(/^#+\s*/, '').trim()
    displayName = baseName
  }

  // Tolerant fallback: catch bracketed types that weren't at the trailing
  // position (legacy behaviour --- HEADING_REGEX only matches a trailing group).
  if (!bracketContent) {
    const typeMatch = baseName.match(/\[(.+?)\]/)
    const parenMatch = !typeMatch ? baseName.match(/\((.+?)\)/) : null
    if (typeMatch) {
      bracketStyle = 'square'
      bracketContent = typeMatch[1]
      baseName = baseName.replace(/\[.+?\]/, '').trim()
      displayName = displayName!.replace(/\[.+?\]/, '').trim()
    } else if (parenMatch) {
      bracketStyle = 'round'
      bracketContent = parenMatch[1]
      baseName = baseName.replace(/\(.+?\)/, '').trim()
      displayName = displayName!.replace(/\(.+?\)/, '').trim()
    }
  }

  // Split bracket contents on commas. Reserved structural names only set the
  // role; real class names become implicit edge targets.
  const targetTypes: { displayName: string; id: string }[] = []
  if (bracketContent) {
    const tokens = bracketContent.split(',').map((t) => t.trim()).filter(Boolean)
    for (const tok of tokens) {
      if (RESERVED_STRUCTURAL_TYPES.has(tok.toLowerCase())) {
        if (!nodeType) nodeType = tok
      } else {
        targetTypes.push({ displayName: tok, id: cleanName(tok) })
      }
    }
    if (!nodeType) {
      // No reserved keyword: bracket style decides the default role.
      nodeType = bracketStyle === 'round' ? 'individual' : 'class'
    }
  } else {
    nodeType = 'individual'
  }

  const cleanBaseName = cleanName(baseName)
  const cleanAdjective = adjective ? cleanName(adjective) : null
  const id = cleanAdjective ? `${cleanAdjective}_${cleanBaseName}` : cleanBaseName

  // Implicit edges: [..] → is_a, (..) → member_of, one per non-reserved token.
  const relationType = bracketStyle === 'round' ? 'member_of' : 'is_a'
  const extraOps: CnlOperation[] = []
  for (const target of targetTypes) {
    extraOps.push({
      type: 'addNode',
      payload: {
        base_name: target.displayName,
        displayName: target.displayName,
        role: 'class',
        options: { adjective: null }
      },
      id: target.id
    })
    extraOps.push({
      type: 'addRelation',
      payload: { source: id, target: target.id, name: relationType, weight: 1 },
      id: `rel_${id}_${relationType}_${target.id}`
    })
  }

  return {
    id,
    type: normalizeRole(nodeType),
    payload: {
      base_name: baseName.trim(),
      displayName: displayName!.trim(),
      options: {
        id,
        role: normalizeRole(nodeType),
        parent_types: targetTypes.map((t) => t.id),
        adjective: adjective ? adjective.trim() : null,
        quantifier: quantifier ? quantifier.trim() : null
      }
    },
    extraOps
  }
}

/**
 * Process the neighborhood (attributes, relations, descriptions) of a node.
 */
function processNeighborhood(nodeId: string, lines: string[]): CnlOperation[] {
  const ops: CnlOperation[] = []
  let content = lines.join('\n')

  const descriptionMatch = content.match(DESCRIPTION_REGEX)
  if (descriptionMatch) {
    const description = descriptionMatch[1].trim()
    ops.push({
      type: 'updateNode',
      payload: { id: nodeId, fields: { description } },
      id: `${nodeId}_description`
    })
    content = content.replace(DESCRIPTION_REGEX, '').trim()
  }

  // Process CNL queries (node-scoped: <rel> what; , <how> Target; , what: value; , attr: what;)
  const cnlQueryLines = new Set<string>()
  for (const line of content.split('\n')) {
    const trimmed = line.trim()

    // <rel> what; — "What is this node <rel> to?"
    const targetMatch = trimmed.match(CNL_QUERY_TARGET_REGEX)
    if (targetMatch) {
      const rel = queriedRelationName(targetMatch[1])
      const goalString = `relation(${prologAtom(nodeId)}, X, ${prologAtom(rel)})`
      const queryId = `query_${fnv1aHash(goalString)}_${nodeId}`
      ops.push({ type: 'addQuery', payload: { id: queryId, goalString, displayString: trimmed }, id: queryId })
      cnlQueryLines.add(trimmed)
      continue
    }

    // <how> Target; — "How does this node relate to Target?"
    const relationMatch = trimmed.match(CNL_QUERY_RELATION_REGEX)
    if (relationMatch) {
      const targetName = relationMatch[2].trim()
      const targetId = cleanName(targetName)
      const goalString = `relation(${prologAtom(nodeId)}, ${prologAtom(targetId)}, X)`
      const queryId = `query_${fnv1aHash(goalString)}_${nodeId}`
      ops.push({ type: 'addQuery', payload: { id: queryId, goalString, displayString: trimmed }, id: queryId })
      cnlQueryLines.add(trimmed)
      continue
    }

    // attr: what; — "What is the value of this attribute?"
    const valueMatch = trimmed.match(CNL_QUERY_VALUE_REGEX)
    if (valueMatch) {
      const attrName = valueMatch[1].trim()
      const goalString = `attribute(${prologAtom(nodeId)}, ${prologAtom(attrName)}, X)`
      const queryId = `query_${fnv1aHash(goalString)}_${nodeId}`
      ops.push({ type: 'addQuery', payload: { id: queryId, goalString, displayString: trimmed }, id: queryId })
      cnlQueryLines.add(trimmed)
      continue
    }

    // what: value; — "WHAT has this value?" — inherently graph-level (unknown subject),
    // so we only mark it as a query line (to prevent mis-parsing as attribute) but
    // do NOT generate a node-scoped query. The graph-level scan handles it.
    const attrMatch = trimmed.match(CNL_QUERY_ATTR_REGEX)
    if (attrMatch) {
      cnlQueryLines.add(trimmed)
      continue
    }

    // who <rel> Target; — graph-level query even inside a node block
    const sourceMatch = trimmed.match(CNL_QUERY_SOURCE_REGEX)
    if (sourceMatch) {
      const rel = queriedRelationName(sourceMatch[1])
      const targetName = sourceMatch[2].trim()
      const targetId = cleanName(targetName)
      const goalString = `relation(X, ${prologAtom(targetId)}, ${prologAtom(rel)})`
      const queryId = `query_${fnv1aHash(goalString)}_${nodeId}`
      ops.push({ type: 'addQuery', payload: { id: queryId, goalString, displayString: trimmed }, id: queryId })
      cnlQueryLines.add(trimmed)
      continue
    }
  }

  // Process attributes — any line with ":" is an attribute (has prefix is optional)
  const attributeLines = content.split('\n').filter((line) => {
    const trimmed = line.trim()
    if (cnlQueryLines.has(trimmed)) return false
    if (!trimmed.includes(':')) return false
    if (trimmed.startsWith('<')) return false
    if (/^!\s*</.test(trimmed)) return false // negated relation, not an attribute
    if (trimmed.startsWith('?-')) return false
    if (/^\s*expression\s*:/i.test(trimmed)) return false
    return true
  })
  for (const line of attributeLines) {
    // Optional leading `!` negates the attribute: `!color: green;` ("does not have color green").
    const negated = /^\s*!/.test(line)
    const attrLine = negated ? line.replace(/^\s*!\s*/, '') : line
    const basicMatch = attrLine.match(/^\s*(?:has\s+)?([^:<{]+?)(?:\s*\{(\w+)\})?\s*:\s*([^;]+);?/)
    if (!basicMatch) continue

    const [, name, abbreviation, fullValue] = basicMatch
    let value = fullValue.trim()
    let unit: string | null = null
    let adverb: string | null = null
    let modality: string | null = null
    let quantifier: string | null = null
    // In a formula, `*` is a multiplication sign and not the start of a unit: `definition: a * b * c;`
    const markup = name.trim().toLowerCase() === 'definition' ? '' : value

    const unitMatch = markup.match(/\*([^*]+)\*/)
    if (unitMatch) {
      unit = unitMatch[1].trim()
      value = value.replace(/\*[^*]+\*/, '').trim()
    }

    const quantifierMatch = markup && value.match(/\*([^*]+)\*/)
    if (quantifierMatch) {
      quantifier = quantifierMatch[1].trim()
      value = value.replace(/\*[^*]+\*/, '').trim()
    }

    const adverbMatch = markup && value.match(/\+\+([^+]+)\+\+/)
    if (adverbMatch) {
      adverb = adverbMatch[1].trim()
      value = value.replace(/\+\+[^+]+\+\+/, '').trim()
    }

    const modalityMatch = markup && value.match(/\[([^\]]+)\]/)
    if (modalityMatch) {
      modality = modalityMatch[1].trim()
      value = value.replace(/\[[^\]]+\]/, '').trim()
    }

    value = value.trim()

    const valueHash = fnv1aHash(String(value))
    const attrId = `attr_${nodeId}_${negated ? 'not_' : ''}${name.trim().toLowerCase().replace(/\s+/g, '_')}_${valueHash}`

    const attributePayload: Record<string, unknown> = {
      source: nodeId,
      name: name.trim(),
      value
    }
    if (abbreviation) attributePayload.abbreviation = abbreviation
    if (unit) attributePayload.unit = unit
    if (quantifier) attributePayload.quantifier = quantifier
    if (adverb) attributePayload.adverb = adverb
    if (modality) attributePayload.modality = modality
    if (negated) attributePayload.negated = true

    ops.push({ type: 'addAttribute', payload: attributePayload, id: attrId })
  }

  // Filter out CNL query lines from content before relation processing
  if (cnlQueryLines.size > 0) {
    content = content
      .split('\n')
      .filter((line) => !cnlQueryLines.has(line.trim()))
      .join('\n')
  }

  // Process relations
  const relationMatches = [...content.matchAll(RELATION_REGEX)]
  for (const match of relationMatches) {
    const [, negationMarker, relationName, targets] = match
    const negated = Boolean(negationMarker)
    const trimmedRelName = relationName.trim()
    const isAccountingRelation = trimmedRelName === 'debit' || trimmedRelName === 'credit'
    const mappedRelName = canonicalRelationName(trimmedRelName)
    for (const rawTarget of targets
      .split(';')
      .map((t) => t.trim())
      .filter(Boolean)) {
      // Extract optional leading weight: "6 CO2" → weight=6, "1500.50 Cash" → weight=1500.5
      let weight = 1
      let target = rawTarget
      const weightMatch = rawTarget.match(/^(\d+(?:\.\d{1,2})?)\s+(.+)$/)
      if (weightMatch) {
        weight = parseFloat(weightMatch[1])
        target = weightMatch[2]
      }

      let targetAdjective: string | null = null
      let targetBaseName = target
      const targetDisplayName = target

      const adjectiveMatch = target.match(/\*\*?([^*]+)\*\*?\s+(.+)/)
      if (adjectiveMatch) {
        targetAdjective = adjectiveMatch[1].trim()
        targetBaseName = adjectiveMatch[2].trim()
      }

      const cleanTargetBaseName = cleanName(targetBaseName)
      const cleanTargetAdjective = targetAdjective ? cleanName(targetAdjective) : null
      const targetId = cleanTargetAdjective ? `${cleanTargetAdjective}_${cleanTargetBaseName}` : cleanTargetBaseName
      // Polarity is part of the edge identity so `<has> X` and `!<has> X` don't collide.
      const relId = `rel_${nodeId}_${negated ? 'not_' : ''}${relationIdPart(trimmedRelName)}_${targetId}`

      ops.push({
        type: 'addNode',
        payload: {
          base_name: targetBaseName,
          displayName: targetDisplayName,
          role: isAccountingRelation ? 'Account' : 'class',
          options: { adjective: targetAdjective }
        },
        id: targetId
      })

      ops.push({
        type: 'addRelation',
        payload: { source: nodeId, target: targetId, name: mappedRelName, weight, negated },
        id: relId
      })
    }
  }

  return ops
}

/**
 * Process the neighborhood of a morph (same as processNeighborhood but with morphId tagging).
 */
function processMorphNeighborhood(nodeId: string, morphId: string, lines: string[]): CnlOperation[] {
  const ops: CnlOperation[] = []
  let content = lines.join('\n')

  const descriptionMatch = content.match(DESCRIPTION_REGEX)
  if (descriptionMatch) {
    const description = descriptionMatch[1].trim()
    ops.push({
      type: 'updateNode',
      payload: { id: nodeId, fields: { description } },
      id: `${nodeId}_description`
    })
    content = content.replace(DESCRIPTION_REGEX, '').trim()
  }

  // Process CNL queries (node-scoped, within morph)
  const cnlQueryLines = new Set<string>()
  for (const line of content.split('\n')) {
    const trimmed = line.trim()

    const targetMatch = trimmed.match(CNL_QUERY_TARGET_REGEX)
    if (targetMatch) {
      const rel = queriedRelationName(targetMatch[1])
      const goalString = `relation(${prologAtom(nodeId)}, X, ${prologAtom(rel)})`
      const queryId = `query_${fnv1aHash(goalString)}_${nodeId}_${morphId}`
      ops.push({ type: 'addQuery', payload: { id: queryId, goalString, displayString: trimmed }, id: queryId })
      cnlQueryLines.add(trimmed)
      continue
    }

    const relationMatch = trimmed.match(CNL_QUERY_RELATION_REGEX)
    if (relationMatch) {
      const targetName = relationMatch[2].trim()
      const targetId = cleanName(targetName)
      const goalString = `relation(${prologAtom(nodeId)}, ${prologAtom(targetId)}, X)`
      const queryId = `query_${fnv1aHash(goalString)}_${nodeId}_${morphId}`
      ops.push({ type: 'addQuery', payload: { id: queryId, goalString, displayString: trimmed }, id: queryId })
      cnlQueryLines.add(trimmed)
      continue
    }

    const valueMatch = trimmed.match(CNL_QUERY_VALUE_REGEX)
    if (valueMatch) {
      const attrName = valueMatch[1].trim()
      const goalString = `attribute(${prologAtom(nodeId)}, ${prologAtom(attrName)}, X)`
      const queryId = `query_${fnv1aHash(goalString)}_${nodeId}_${morphId}`
      ops.push({ type: 'addQuery', payload: { id: queryId, goalString, displayString: trimmed }, id: queryId })
      cnlQueryLines.add(trimmed)
      continue
    }

    // what: value; — graph-level only (see processNeighborhood comment)
    const attrMatch = trimmed.match(CNL_QUERY_ATTR_REGEX)
    if (attrMatch) {
      cnlQueryLines.add(trimmed)
      continue
    }

    // who <rel> Target; — graph-level query even inside a morph block
    const sourceMatch = trimmed.match(CNL_QUERY_SOURCE_REGEX)
    if (sourceMatch) {
      const rel = queriedRelationName(sourceMatch[1])
      const targetName = sourceMatch[2].trim()
      const targetId = cleanName(targetName)
      const goalString = `relation(X, ${prologAtom(targetId)}, ${prologAtom(rel)})`
      const queryId = `query_${fnv1aHash(goalString)}_${nodeId}_${morphId}`
      ops.push({ type: 'addQuery', payload: { id: queryId, goalString, displayString: trimmed }, id: queryId })
      cnlQueryLines.add(trimmed)
      continue
    }
  }

  // Process attributes — any line with ":" is an attribute (has prefix is optional)
  const attributeLines = content.split('\n').filter((line) => {
    const trimmed = line.trim()
    if (cnlQueryLines.has(trimmed)) return false
    if (!trimmed.includes(':')) return false
    if (trimmed.startsWith('<')) return false
    if (/^!\s*</.test(trimmed)) return false // negated relation, not an attribute
    if (trimmed.startsWith('?-')) return false
    if (/^\s*expression\s*:/i.test(trimmed)) return false
    return true
  })
  for (const line of attributeLines) {
    // Optional leading `!` negates the attribute: `!color: green;` ("does not have color green").
    const negated = /^\s*!/.test(line)
    const attrLine = negated ? line.replace(/^\s*!\s*/, '') : line
    const basicMatch = attrLine.match(/^\s*(?:has\s+)?([^:<{]+?)(?:\s*\{(\w+)\})?\s*:\s*([^;]+);?/)
    if (!basicMatch) continue

    const [, name, abbreviation, fullValue] = basicMatch
    let value = fullValue.trim()
    let unit: string | null = null
    let adverb: string | null = null
    let modality: string | null = null
    let quantifier: string | null = null
    // In a formula, `*` is a multiplication sign and not the start of a unit: `definition: a * b * c;`
    const markup = name.trim().toLowerCase() === 'definition' ? '' : value

    const unitMatch = markup.match(/\*([^*]+)\*/)
    if (unitMatch) {
      unit = unitMatch[1].trim()
      value = value.replace(/\*[^*]+\*/, '').trim()
    }

    const quantifierMatch = markup && value.match(/\*([^*]+)\*/)
    if (quantifierMatch) {
      quantifier = quantifierMatch[1].trim()
      value = value.replace(/\*[^*]+\*/, '').trim()
    }

    const adverbMatch = markup && value.match(/\+\+([^+]+)\+\+/)
    if (adverbMatch) {
      adverb = adverbMatch[1].trim()
      value = value.replace(/\+\+[^+]+\+\+/, '').trim()
    }

    const modalityMatch = markup && value.match(/\[([^\]]+)\]/)
    if (modalityMatch) {
      modality = modalityMatch[1].trim()
      value = value.replace(/\[[^\]]+\]/, '').trim()
    }

    value = value.trim()

    const valueHash = fnv1aHash(String(value))
    const attrId = `attr_${nodeId}_${negated ? 'not_' : ''}${name.trim().toLowerCase().replace(/\s+/g, '_')}_${valueHash}`

    const attributePayload: Record<string, unknown> = {
      source: nodeId,
      name: name.trim(),
      value,
      morphId
    }
    if (abbreviation) attributePayload.abbreviation = abbreviation
    if (unit) attributePayload.unit = unit
    if (quantifier) attributePayload.quantifier = quantifier
    if (adverb) attributePayload.adverb = adverb
    if (modality) attributePayload.modality = modality
    if (negated) attributePayload.negated = true

    ops.push({ type: 'addAttribute', payload: attributePayload, id: attrId })
  }

  // Filter out CNL query lines from content before relation processing
  if (cnlQueryLines.size > 0) {
    content = content
      .split('\n')
      .filter((line) => !cnlQueryLines.has(line.trim()))
      .join('\n')
  }

  // Process relations (with morphId tagging)
  const relationMatches = [...content.matchAll(RELATION_REGEX)]
  for (const match of relationMatches) {
    const [, negationMarker, relationName, targets] = match
    const negated = Boolean(negationMarker)
    const trimmedRelName = relationName.trim()
    const isAccountingRelation = trimmedRelName === 'debit' || trimmedRelName === 'credit'
    const mappedRelName = canonicalRelationName(trimmedRelName)
    for (const rawTarget of targets
      .split(';')
      .map((t) => t.trim())
      .filter(Boolean)) {
      // Extract optional leading weight: "6 CO2" → weight=6, "1500.50 Cash" → weight=1500.5
      let weight = 1
      let target = rawTarget
      const weightMatch = rawTarget.match(/^(\d+(?:\.\d{1,2})?)\s+(.+)$/)
      if (weightMatch) {
        weight = parseFloat(weightMatch[1])
        target = weightMatch[2]
      }

      let targetAdjective: string | null = null
      let targetBaseName = target
      const targetDisplayName = target

      const adjectiveMatch = target.match(/\*\*?([^*]+)\*\*?\s+(.+)/)
      if (adjectiveMatch) {
        targetAdjective = adjectiveMatch[1].trim()
        targetBaseName = adjectiveMatch[2].trim()
      }

      const cleanTargetBaseName = cleanName(targetBaseName)
      const cleanTargetAdjective = targetAdjective ? cleanName(targetAdjective) : null
      const targetId = cleanTargetAdjective ? `${cleanTargetAdjective}_${cleanTargetBaseName}` : cleanTargetBaseName
      // Polarity is part of the edge identity so `<has> X` and `!<has> X` don't collide.
      const relId = `rel_${nodeId}_${negated ? 'not_' : ''}${relationIdPart(trimmedRelName)}_${targetId}`

      ops.push({
        type: 'addNode',
        payload: {
          base_name: targetBaseName,
          displayName: targetDisplayName,
          role: isAccountingRelation ? 'Account' : 'class',
          options: { adjective: targetAdjective }
        },
        id: targetId
      })

      ops.push({
        type: 'addRelation',
        payload: { source: nodeId, target: targetId, name: mappedRelName, weight, negated, morphId },
        id: relId
      })
    }
  }

  return ops
}

/**
 * Parse CNL text into an array of operations.
 */
export function getOperationsFromCnl(cnlText: string): CnlOperation[] {
  if (!cnlText) {
    return []
  }

  resetMorphCounter()

  const operations: CnlOperation[] = []
  const blocks = parseAllBlocks(cnlText)

  for (const block of blocks) {
    if (block.type === 'mindmap') {
      operations.push(...parseMindmapBlock(block.lines))
    } else {
      const blockText = block.lines.join('\n')
      const structuralTree = buildStructuralTree(blockText)

      for (const nodeBlock of structuralTree) {
        const { id: nodeId, payload: nodePayload, extraOps: implicitTypeOps } = processNodeHeading(nodeBlock.heading)
        operations.push({ type: 'addNode', payload: nodePayload, id: nodeId })
        // Implicit is_a / member_of edges from [..] and (..) on the heading
        operations.push(...implicitTypeOps)

        const neighborhoodOps = processNeighborhood(nodeId, nodeBlock.content)
        operations.push(...neighborhoodOps)

        for (const morph of nodeBlock.morphs || []) {
          const morphId = generateMorphId(nodeId, morph.name)

          operations.push({
            type: 'addMorph',
            payload: {
              nodeId,
              morph: {
                morph_id: morphId,
                node_id: nodeId,
                name: morph.name,
                relationNode_ids: [],
                attributeNode_ids: []
              }
            },
            id: `${nodeId}_morph_${morph.name}`
          })

          const morphOps = processMorphNeighborhood(nodeId, morphId, morph.content)
          operations.push(...morphOps)
        }
      }
    }
  }

  // graph description from full text (works across all blocks)
  const graphDescriptionMatch = cnlText.match(GRAPH_DESCRIPTION_REGEX)
  if (graphDescriptionMatch) {
    const description = graphDescriptionMatch[1].trim()
    operations.push({ type: 'updateGraphDescription', payload: { description }, id: 'graph_description' })
  }

  // currency setting (graph-level line: "currency: USD;")
  const currencyMatch = cnlText.match(CURRENCY_REGEX)
  if (currencyMatch) {
    operations.push({ type: 'setCurrency', payload: { currency: currencyMatch[1].trim() }, id: 'graph_currency' })
  }

  // expression directive (graph-level: "expression: (a + b) * c;")
  const expressionMatch = cnlText.match(EXPRESSION_REGEX)
  if (expressionMatch) {
    const expression = expressionMatch[1].trim()
    const eqId = `eq_${fnv1aHash(expression)}`
    operations.push({ type: 'addExpression', payload: { expression }, id: eqId })
  }

  // Parse ?- query lines (graph-level Prolog queries)
  const allLines = cnlText.split('\n')
  for (let lineIdx = 0; lineIdx < allLines.length; lineIdx++) {
    const queryMatch = allLines[lineIdx].match(QUERY_REGEX)
    if (queryMatch) {
      const goalString = queryMatch[1].trim()
      const queryId = `query_${fnv1aHash(goalString)}_${lineIdx}`
      operations.push({
        type: 'addQuery',
        payload: { id: queryId, goalString, line: lineIdx + 1 },
        id: queryId
      })
    }
  }

  // Parse graph-level CNL queries (who <rel> Target; , what: value; , attr: what;)
  // These are lines NOT inside a # node heading block.
  // Wh-word query lines are excluded from nodeBlockLineIndices so they are
  // always processed by the graph-level scan (even when placed after a heading).
  const nodeBlockLineIndices = new Set<number>()
  const rawLines = cnlText.split('\n')
  let inNodeBlock = false
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i]
    const trimmed = line.trim()

    // Wh-word query lines are never part of a node block — always graph-level
    if (CNL_QUERY_SOURCE_REGEX.test(trimmed)) continue
    if (CNL_QUERY_ATTR_REGEX.test(trimmed)) continue
    if (CNL_QUERY_VALUE_REGEX.test(trimmed)) continue

    if (/^\s*#\s*[^#\s]/.test(line)) {
      inNodeBlock = true
      nodeBlockLineIndices.add(i)
    } else if (inNodeBlock) {
      nodeBlockLineIndices.add(i)
    }
  }

  // Deduplicate by goalString to avoid duplicates when a query line is
  // processed both by processNeighborhood() and the graph-level scan.
  const seenGoalStrings = new Set<string>()
  for (const op of operations) {
    if (op.type === 'addQuery') {
      const payload = op.payload as { goalString: string }
      seenGoalStrings.add(payload.goalString)
    }
  }

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
    if (nodeBlockLineIndices.has(lineIdx)) continue
    const trimmed = rawLines[lineIdx].trim()
    if (!trimmed) continue

    // who <rel> Target; — "Who <rel> Target?"
    const sourceMatch = trimmed.match(CNL_QUERY_SOURCE_REGEX)
    if (sourceMatch) {
      const rel = queriedRelationName(sourceMatch[1])
      const targetName = sourceMatch[2].trim()
      const targetId = cleanName(targetName)
      const goalString = `relation(X, ${prologAtom(targetId)}, ${prologAtom(rel)})`
      if (!seenGoalStrings.has(goalString)) {
        const queryId = `query_${fnv1aHash(goalString)}_${lineIdx}`
        operations.push({
          type: 'addQuery',
          payload: { id: queryId, goalString, displayString: trimmed, line: lineIdx + 1 },
          id: queryId
        })
        seenGoalStrings.add(goalString)
      }
      continue
    }

    // attr: what; — "What has this attribute?" (graph-level)
    const valueMatch = trimmed.match(CNL_QUERY_VALUE_REGEX)
    if (valueMatch) {
      const attrName = valueMatch[1].trim()
      const goalString = `attribute(X, ${prologAtom(attrName)}, Y)`
      if (!seenGoalStrings.has(goalString)) {
        const queryId = `query_${fnv1aHash(goalString)}_${lineIdx}`
        operations.push({
          type: 'addQuery',
          payload: { id: queryId, goalString, displayString: trimmed, line: lineIdx + 1 },
          id: queryId
        })
        seenGoalStrings.add(goalString)
      }
      continue
    }

    // what: value; — "What node has attribute value?"
    const attrMatch = trimmed.match(CNL_QUERY_ATTR_REGEX)
    if (attrMatch) {
      const value = attrMatch[1].trim()
      const goalString = `attribute(X, Y, ${prologAtom(value)})`
      if (!seenGoalStrings.has(goalString)) {
        const queryId = `query_${fnv1aHash(goalString)}_${lineIdx}`
        operations.push({
          type: 'addQuery',
          payload: { id: queryId, goalString, displayString: trimmed, line: lineIdx + 1 },
          id: queryId
        })
        seenGoalStrings.add(goalString)
      }
      continue
    }
  }

  return operations
}
