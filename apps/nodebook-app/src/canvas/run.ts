/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { ProcessModel } from '@nodebook/dom'
import { buildProcessModel, fireProcessTransition, isTransitionEnabled } from '@nodebook/dom'
import type { View } from './view'

/** How much there is of each thing while processes are tried out. It is never written into the text. */
export type Amounts = Map<string, number>

/** The processes that can be run, or null. Transactions and functions run on nodeBook pages only. */
export const processesOf = (view: View): ProcessModel | null =>
  buildProcessModel({
    edges: view.edges,
    nodes: view.nodes.filter((n) => n.role !== 'Transaction' && n.role !== 'Function')
  })

// Amounts have at most two decimals. Without rounding 0.3 − 0.1 − 0.2 isn't 0
const round = (amounts: Amounts): Amounts =>
  new Map([...amounts].map(([id, amount]) => [id, Math.round(amount * 100) / 100]))

/**
 * Enough for one run of everything that no process makes. So an egg has to hatch before there is a tadpole.
 * In a cycle that can't start in this way, everything that goes in is there.
 */
export function startAmounts(model: ProcessModel): Amounts {
  const made = new Set([...model.postArcs.values()].flat().map((arc) => arc.placeId))
  const amounts = new Map(
    [...model.initialMarking].map(([id, amount]) => [id, made.has(id) ? 0 : amount])
  )
  return model.transitionIds.some((id) => isTransitionEnabled(model, amounts, id))
    ? amounts
    : model.initialMarking
}

/** Adds as much of a thing as one run of a process needs, or 1 if no process needs it. */
export function addMore(model: ProcessModel, amounts: Amounts, thing: string): Amounts {
  const more = model.initialMarking.get(thing) || 1
  return round(new Map(amounts).set(thing, (amounts.get(thing) ?? 0) + more))
}

/** Runs the process once. Otherwise tells in a sentence why it can't run. */
export function runOnce(
  model: ProcessModel,
  amounts: Amounts,
  process: string,
  nameOf: (id: string) => string
): { amounts: Amounts } | { problem: string } {
  const next = fireProcessTransition(model, amounts, process)
  if (next) return { amounts: round(next) }
  const needed = new Map<string, number>()
  for (const { placeId, weight } of model.priorArcs.get(process) ?? [])
    needed.set(placeId, (needed.get(placeId) ?? 0) + weight)
  if (needed.size === 0)
    return { problem: `Nothing goes into “${nameOf(process)}” yet, so it can’t run.` }
  const missing = [...needed]
    .filter(([id, amount]) => (amounts.get(id) ?? 0) < amount)
    .map(([id, amount]) => `${amount} ${nameOf(id)} (there is ${amounts.get(id) || 'none'})`)
  return { problem: `“${nameOf(process)}” can’t run. It needs ${missing.join(' and ')}.` }
}
