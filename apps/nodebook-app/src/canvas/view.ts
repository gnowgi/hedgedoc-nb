/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type {
  AttributeRef,
  CnlAttribute,
  CnlEdge,
  CnlGraphData,
  CnlNode,
  InferredEdge,
  RelationRef
} from '@nodebook/core'
import {
  getLinesOfNode,
  getMergedSchemas,
  getOperationsFromCnl,
  operationsToGraph,
  TransitiveClosureEngine
} from '@nodebook/core'
import { INPUT, onlyTypes, OUTPUT, resolveCurrencySymbol } from '@nodebook/react/process-map'

/** What the canvas shows: the graph, reduced to the state that is chosen for each node. */
export interface View {
  nodes: CnlNode[]
  edges: CnlEdge[]
  attributes: CnlAttribute[]
  inferred: InferredEdge[]
  /** The chosen state of the nodes that aren't drawn in their usual state */
  states: Record<string, string>
  abbreviations: CnlGraphData['abbreviations']
  /** The symbol of the currency in a ledger */
  currency: string
  /** Nodes that only exist as the type of others, as in "# Citrate [Metabolite]" */
  types: Set<string>
}

export function buildView(text: string, states: Record<string, string>): View {
  const graph: CnlGraphData = operationsToGraph(getOperationsFromCnl(text))
  const active = new Set(
    graph.nodes.map(
      (n) => (n.morphs.find((m, i) => i > 0 && m.name === states[n.id]) ?? n.morphs[0]).morph_id
    )
  )
  const unique = <T extends { id: string; morph_ids: string[] }>(items: T[]): T[] => {
    const seen = new Set<string>()
    return items.filter(
      (item) => active.has(item.morph_ids[0]) && !seen.has(item.id) && seen.add(item.id)
    )
  }
  const edges = unique(graph.edges)
  const attributes = unique(graph.attributes)
  let inferred: InferredEdge[] = []
  try {
    inferred = new TransitiveClosureEngine().infer(
      { ...graph, edges, attributes },
      getMergedSchemas()
    ).inferredEdges
  } catch (error) {
    console.error('Conclusions are not available', error)
  }
  // A node that is only mentioned in another state would stand there without any relation
  const linked = new Set(edges.flatMap((e) => [e.source_id, e.target_id]))
  const linkedElsewhere = new Set(graph.edges.map((e) => e.target_id))
  const nodes = graph.nodes.filter(
    (n) =>
      linked.has(n.id) || !linkedElsewhere.has(n.id) || getLinesOfNode(text, n.id).own.length > 0
  )
  const shownStates = Object.fromEntries(
    graph.nodes.flatMap((n) =>
      n.morphs
        .slice(1)
        .filter((m) => active.has(m.morph_id))
        .map((m) => [n.id, m.name])
    )
  )
  const types = onlyTypes(text, nodes)
  return {
    nodes,
    edges,
    attributes,
    inferred,
    states: shownStates,
    abbreviations: graph.abbreviations,
    currency: resolveCurrencySymbol(graph.currency),
    types
  }
}

export function stateNameOf(
  view: View,
  node: string,
  morphId: string | undefined
): string | undefined {
  const morphs = view.nodes.find((n) => n.id === node)?.morphs ?? []
  const index = morphs.findIndex((m) => m.morph_id === morphId)
  return index > 0 ? morphs[index].name : undefined
}

export const relationRef = (view: View, e: CnlEdge): RelationRef => ({
  source: e.source_id,
  name: e.name,
  target: e.target_id,
  negated: e.negated,
  morph: stateNameOf(view, e.source_id, e.morph_ids[0])
})

export const attributeRef = (view: View, a: CnlAttribute): AttributeRef => ({
  node: a.source_id,
  name: a.name,
  value: a.value,
  negated: a.negated,
  morph: stateNameOf(view, a.source_id, a.morph_ids[0])
})

/** The value of a property as it is written in CNL */
export const valueText = (a: CnlAttribute): string =>
  [
    a.quantifier && `*${a.quantifier}*`,
    a.value,
    a.unit && `*${a.unit}*`,
    a.adverb && `++${a.adverb}++`,
    a.modality && `[${a.modality}]`
  ]
    .filter(Boolean)
    .join(' ')

/** What goes into a process and what comes out of it */
export { INPUT, OUTPUT }

export const readable = (relation: string): string =>
  relation === INPUT ? 'goes in' : relation === OUTPUT ? 'comes out' : relation.replace(/_/g, ' ')

/** A relation as a sentence. The thing that goes into a process comes first. */
export const sentenceParts = (e: {
  source_id: string
  target_id: string
  name: string
}): [string, string, string] =>
  e.name === INPUT
    ? [e.target_id, 'goes into', e.source_id]
    : e.name === OUTPUT
      ? [e.target_id, 'comes out of', e.source_id]
      : [e.source_id, readable(e.name), e.target_id]

/** The stated links that a conclusion rests on, as sentences */
export function reasonsFor(view: View, edge: InferredEdge): string[] {
  const nameOf = (id: string) => view.nodes.find((n) => n.id === id)?.name ?? id
  return edge.proofPath.map((id) => {
    const step = view.edges.find((e) => e.id === id) ?? view.inferred.find((e) => e.id === id)
    return step ? `${nameOf(step.source_id)} ${readable(step.name)} ${nameOf(step.target_id)}` : id
  })
}
