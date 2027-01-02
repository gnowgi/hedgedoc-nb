/*
 * SPDX-FileCopyrightText: 2025 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { MergedSchemas } from './schema-store'
import type { CnlGraphData, CnlQuery, QueryBindings, QueryResult } from './types'

let plInstance: { create(limit?: number): TauSession } | null = null

interface TauSession {
  consult(program: string, options?: { success?: () => void; error?: (err: unknown) => void }): void
  query(goal: string, options?: { success?: (goal: unknown) => void; error?: (err: unknown) => void }): void
  answer(options: {
    success?: (answer: TauAnswer | false) => void
    error?: (err: unknown) => void
    fail?: () => void
    limit?: number
  }): void
  format_answer(answer: TauAnswer): string
}

interface TauAnswer {
  id: string
  links: Record<string, { id: string; toJavaScript: () => unknown }>
}

// tau-prolog's core.js assigns several module-level names without declaring
// them (sloppy-mode implicit globals: `tau_file_system = {...}`). Bundlers
// that wrap CommonJS in strict mode (esbuild IIFE/CJS output) turn those
// assignments into ReferenceErrors. Predefining the names as global
// properties makes the assignments resolve in strict mode too.
const TAU_IMPLICIT_GLOBALS = [
  'tau_file_system',
  'tau_user_input',
  'tau_user_output',
  'tau_user_error',
  'nodejs_file_system',
  'nodejs_user_input',
  'nodejs_user_output',
  'nodejs_user_error'
]

/**
 * Lazily load and cache the tau-prolog module.
 * Uses dynamic import for code splitting.
 */
async function getTauProlog(): Promise<typeof plInstance> {
  if (plInstance) return plInstance
  const globals = globalThis as unknown as Record<string, unknown>
  for (const name of TAU_IMPLICIT_GLOBALS) {
    if (!(name in globals)) globals[name] = undefined
  }
  const mod = await import('tau-prolog')
  plInstance = mod.default as unknown as typeof plInstance
  return plInstance
}

/** Escape a string for use as a Prolog atom (single-quoted, escaping internal quotes). */
function prologAtom(s: string): string {
  const escaped = s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  return `'${escaped}'`
}

/**
 * Generate a Prolog program string from CnlGraphData and merged schemas.
 * Produces facts for nodes, explicit relations, attributes, types, and schema metadata,
 * plus derived rules for transitive closure, symmetry, inverse, and membership inheritance.
 */
export function generatePrologProgram(graphData: CnlGraphData, schemas: MergedSchemas): string {
  const lines: string[] = []

  // Declare schema-metadata predicates dynamic so that referencing them when no
  // relation carries the property (e.g. a graph with transitive but no symmetric
  // relations) fails cleanly instead of raising an existence_error.
  lines.push(':- dynamic(transitive/1).')
  lines.push(':- dynamic(symmetric/1).')
  lines.push(':- dynamic(inverse/2).')
  lines.push('')

  // Node facts: node(Id, Name, Role)
  for (const node of graphData.nodes) {
    lines.push(`node(${prologAtom(node.id)}, ${prologAtom(node.name)}, ${prologAtom(node.role)}).`)
  }

  // Explicit relation facts: explicit_relation(Source, Target, RelName)
  // Negated relations are explicit non-facts; they must not be asserted as
  // positive Prolog facts (which would drive transitive/symmetric inference).
  for (const edge of graphData.edges) {
    if (edge.negated) continue
    lines.push(
      `explicit_relation(${prologAtom(edge.source_id)}, ${prologAtom(edge.target_id)}, ${prologAtom(edge.name)}).`
    )
  }

  // Attribute facts: attribute(NodeId, AttrName, Value)
  // Negated attributes are explicit non-facts; don't assert them as positive facts.
  for (const attr of graphData.attributes) {
    if (attr.negated) continue
    lines.push(`attribute(${prologAtom(attr.source_id)}, ${prologAtom(attr.name)}, ${prologAtom(attr.value)}).`)
    if (attr.unit) {
      lines.push(`attribute_unit(${prologAtom(attr.source_id)}, ${prologAtom(attr.name)}, ${prologAtom(attr.unit)}).`)
    }
  }

  // Type facts: has_type(NodeId, TypeName)
  for (const node of graphData.nodes) {
    lines.push(`has_type(${prologAtom(node.id)}, ${prologAtom(node.role)}).`)
  }

  // Schema metadata facts
  for (const rel of schemas.relationTypes) {
    if (rel.transitive) {
      lines.push(`transitive(${prologAtom(rel.name)}).`)
    }
    if (rel.symmetric) {
      lines.push(`symmetric(${prologAtom(rel.name)}).`)
    }
    if (rel.inverse_name) {
      lines.push(`inverse(${prologAtom(rel.name)}, ${prologAtom(rel.inverse_name)}).`)
    }
  }

  // Derived rules for relation/3
  lines.push('')
  lines.push('% List membership helper (avoids loading the tau-prolog lists module)')
  lines.push('member_(E, [E|_]).')
  lines.push('member_(E, [_|T]) :- member_(E, T).')
  lines.push('')
  lines.push('% Base case: explicit relations are relations')
  lines.push('relation(X, Y, R) :- explicit_relation(X, Y, R).')
  lines.push('')
  lines.push('% Symmetric relations (non-recursive)')
  lines.push('relation(X, Y, R) :- symmetric(R), explicit_relation(Y, X, R).')
  lines.push('')
  lines.push('% Inverse relations (non-recursive)')
  lines.push('relation(X, Y, Inv) :- inverse(R, Inv), explicit_relation(Y, X, R).')
  lines.push('')
  lines.push('% One hop for transitive closure: an explicit edge or its symmetric image')
  lines.push('tstep(X, Y, R) :- explicit_relation(X, Y, R).')
  lines.push('tstep(X, Y, R) :- symmetric(R), explicit_relation(Y, X, R).')
  lines.push('')
  lines.push('% Cycle-safe transitive closure: a visited-path accumulator forbids')
  lines.push('% revisiting a node, so cyclic relations (e.g. A>B>C>A) terminate.')
  lines.push('relation(X, Z, R) :- transitive(R), tstep(X, Y, R), treach(Y, Z, R, [X, Y]), X \\= Z.')
  lines.push('treach(Y, Y, _, _).')
  lines.push('treach(Y, Z, R, V) :- tstep(Y, W, R), \\+ member_(W, V), treach(W, Z, R, [W|V]).')
  lines.push('')
  lines.push('% Membership inheritance: member_of(X,A) + is_a(A,B) => member_of(X,B)')
  lines.push(`relation(X, B, 'member_of') :- explicit_relation(X, A, 'member_of'), relation(A, B, 'is_a'), X \\= B.`)
  lines.push('')
  lines.push('% Instance inheritance: instance_of(X,A) + is_a(A,B) => instance_of(X,B)')
  lines.push(
    `relation(X, B, 'instance_of') :- explicit_relation(X, A, 'instance_of'), relation(A, B, 'is_a'), X \\= B.`
  )

  return lines.join('\n')
}

/** Promise wrapper for session.consult(). */
function consultAsync(session: TauSession, program: string): Promise<void> {
  return new Promise((resolve, reject) => {
    session.consult(program, {
      success: () => resolve(),
      error: (err) => reject(err)
    })
  })
}

/** Promise wrapper for session.query(). */
function queryAsync(session: TauSession, goal: string): Promise<void> {
  return new Promise((resolve, reject) => {
    session.query(goal, {
      success: () => resolve(),
      error: (err) => reject(err)
    })
  })
}

/** Collect all answers from a query up to a limit. */
function collectAnswers(session: TauSession, limit: number): Promise<{ formatted: string[]; raw: TauAnswer[] }> {
  return new Promise((resolve) => {
    const formatted: string[] = []
    const raw: TauAnswer[] = []

    function nextAnswer(): void {
      if (formatted.length >= limit) {
        resolve({ formatted, raw })
        return
      }
      session.answer({
        success: (answer) => {
          if (answer === false) {
            resolve({ formatted, raw })
            return
          }
          formatted.push(session.format_answer(answer))
          raw.push(answer)
          nextAnswer()
        },
        error: () => resolve({ formatted, raw }),
        fail: () => resolve({ formatted, raw })
      })
    }

    nextAnswer()
  })
}

/**
 * Parse a formatted Prolog answer like "X = val, Y = val2 ;" into a QueryBindings object.
 * Tau Prolog format_answer returns strings like:
 * - "X = foo, Y = bar ;" (with substitutions)
 * - "true ;" (for ground queries)
 */
function parseFormattedAnswer(formatted: string): QueryBindings {
  const bindings: QueryBindings = {}
  // Remove trailing " ;" or " ."
  const cleaned = formatted.replace(/\s*[;.]\s*$/, '').trim()
  if (cleaned === 'true' || cleaned === '') return bindings

  // Split on ", " but be careful with nested terms
  const parts = cleaned.split(/,\s*(?=[A-Z_]\w*\s*=)/)
  for (const part of parts) {
    const eqIdx = part.indexOf('=')
    if (eqIdx === -1) continue
    const varName = part.slice(0, eqIdx).trim()
    const value = part.slice(eqIdx + 1).trim()
    bindings[varName] = value
  }
  return bindings
}

/**
 * Execute Prolog queries against the graph data.
 * End-to-end: generate program, consult, then run each query.
 */
export async function executePrologQueries(
  graphData: CnlGraphData,
  schemas: MergedSchemas,
  queries: CnlQuery[],
  limit = 50
): Promise<QueryResult[]> {
  const pl = await getTauProlog()
  if (!pl) throw new Error('Failed to load tau-prolog')

  const session = pl.create(limit * 1000) // inference limit
  const program = generatePrologProgram(graphData, schemas)

  await consultAsync(session, program)

  const results: QueryResult[] = []
  for (const query of queries) {
    try {
      // Ensure goal ends with a period
      const goal = query.goalString.endsWith('.') ? query.goalString : query.goalString + '.'
      await queryAsync(session, goal)
      const { formatted } = await collectAnswers(session, limit)

      // Prolog finds the same answer once for each way to prove it
      const bindings = [...new Set(formatted)].map(parseFormattedAnswer)
      results.push({
        queryId: query.id,
        goalString: query.goalString,
        displayString: query.displayString,
        bindings,
        error: null,
        timedOut: false
      })
    } catch (err) {
      const errMsg = String(err)
      results.push({
        queryId: query.id,
        goalString: query.goalString,
        displayString: query.displayString,
        bindings: [],
        error: errMsg,
        timedOut: errMsg.includes('limit')
      })
    }
  }

  return results
}

/**
 * Query all inferred relation(X, Y, R) from the Prolog engine.
 * Returns edges that are not in the explicit set.
 */
export async function queryInferredRelations(
  graphData: CnlGraphData,
  schemas: MergedSchemas,
  limit = 200
): Promise<Array<{ source: string; target: string; relation: string }>> {
  const pl = await getTauProlog()
  if (!pl) throw new Error('Failed to load tau-prolog')

  const session = pl.create(limit * 1000)
  const program = generatePrologProgram(graphData, schemas)
  await consultAsync(session, program)

  // Query all relation(X, Y, R) facts
  await queryAsync(session, 'relation(X, Y, R).')
  const { raw } = await collectAnswers(session, limit)

  // Build set of explicit edges for filtering (negated edges aren't positive
  // facts, so they shouldn't suppress a positive inferred edge of the same triple)
  const explicitKeys = new Set<string>()
  for (const edge of graphData.edges) {
    if (edge.negated) continue
    explicitKeys.add(`${edge.source_id}|${edge.target_id}|${edge.name}`)
  }

  const inferred: Array<{ source: string; target: string; relation: string }> = []
  for (const answer of raw) {
    const x = answer.links['X']?.toJavaScript?.()
    const y = answer.links['Y']?.toJavaScript?.()
    const r = answer.links['R']?.toJavaScript?.()
    if (typeof x === 'string' && typeof y === 'string' && typeof r === 'string') {
      const key = `${x}|${y}|${r}`
      if (!explicitKeys.has(key)) {
        inferred.push({ source: x, target: y, relation: r })
      }
    }
  }

  return inferred
}
