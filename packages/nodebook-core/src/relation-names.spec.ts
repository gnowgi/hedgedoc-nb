/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { canonicalRelationName, getMergedSchemas, getOperationsFromCnl, operationsToGraph, relationLabel } from './index'
import { PrologInferenceEngine, TransitiveClosureEngine } from './inference-engine'

const facts = async (text: string) => {
  const graph = operationsToGraph(getOperationsFromCnl(text))
  const schemas = getMergedSchemas()
  const list = (edges: Array<{ source_id: string; name: string; target_id: string }>) =>
    edges.map((e) => `${e.source_id} ${e.name} ${e.target_id}`).sort()
  const prolog = await new PrologInferenceEngine().inferAsync(graph, schemas, graph.queries)
  return {
    stated: list(graph.edges),
    simple: list(new TransitiveClosureEngine().infer(graph, schemas).inferredEdges),
    full: list(prolog.inferredEdges),
    queryResults: prolog.queryResults
  }
}

describe('names of relations', () => {
  it.each(['is_a', 'is a', 'Is A', 'is an', 'are', 'type of', 'type_of', 'is a type of', 'is_a_type_of'])(
    'reasons with "%s" as with is_a',
    async (name) => {
      const result = await facts(`# Whale [class]\n<${name}> Mammal;\n\n# Mammal [class]\n<${name}> Animal;`)
      expect(result.stated).toEqual(['mammal is_a animal', 'whale is_a mammal'])
      expect(result.simple).toEqual(['whale is_a animal'])
      expect(result.full).toEqual(['animal includes mammal', 'mammal includes whale', 'whale is_a animal'])
    }
  )

  it('follows parts of parts, with and without an underscore', async () => {
    const result = await facts('# Nail [class]\n<part of> Finger;\n\n# Finger [class]\n<part_of> Hand;')
    expect(result.full).toContain('nail part_of hand')
  })

  it('works in states and mind maps', async () => {
    const state = await facts('# Frog [class]\n<lives on> Land;\n\n## tadpole\n<are> Larva;')
    expect(state.stated).toContain('frog is_a larva')
    expect((await facts('# Animal <part of>\n- Cell')).stated).toEqual(['animal part_of cell'])
  })

  it('gives a fact that is written twice one id, so that it is drawn once', () => {
    const { edges } = operationsToGraph(getOperationsFromCnl('# Whale [Mammal]\n<is a> Mammal;\n<type of> Mammal;'))
    expect(new Set(edges.map((e) => e.id)).size).toBe(1)
  })

  it('concludes nothing from <includes> and from a plain <is>', async () => {
    expect((await facts('# Body [class]\n<includes> Heart;\n<is> Warm;')).full).toEqual([])
  })

  it.each(['who <is a type of> Animal;', 'who <are> Animal;'])('answers %s', async (query) => {
    const { queryResults } = await facts(`# Whale [class]\n<is a> Animal;\n\n${query}`)
    expect(JSON.stringify(queryResults)).toContain('whale')
  })

  it.each(['includes', 'has_subtype'])('answers what <%s>', async (name) => {
    const { queryResults } = await facts(`# Whale [class]\n<is a> Animal;\n\n# Animal [class]\n<${name}> what;`)
    expect(JSON.stringify(queryResults)).toContain('whale')
  })

  it('leaves other names alone', () => {
    for (const name of ['is', 'lives in', 'lives_in', 'constructor']) expect(canonicalRelationName(name)).toBe(name)
    expect(['is_a', 'has_part', 'lives_in'].map(relationLabel)).toEqual(['is a', 'has part', 'lives_in'])
  })
})
