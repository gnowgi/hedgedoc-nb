/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { evaluateExpression } from './nodebook-evaluator'
import type { CnlGraphData } from './types'

/**
 * What running means in a graph.
 * - amounts: what goes in is used up, what comes out is made
 * - money: each transaction is recorded once, and changes the balances
 * - numbers: functions calculate. A number isn't used up, because several functions can need it.
 */
export type RunKind = 'amounts' | 'money' | 'numbers'

export type AccountType = 'Asset' | 'Liability' | 'Equity' | 'Revenue' | 'Expense'

interface Arc {
  place: string
  weight: number
}

export interface RunModel {
  kind: RunKind
  processes: string[]
  places: Set<string>
  /** Accounts that grow when they are credited: what somebody owes, owns or has earned */
  creditAccounts: Set<string>
  /** Assets, liabilities and so on */
  accountTypes: Map<string, AccountType>
  /** Functions with their formulas */
  formulas: Map<string, string>
  inputs: Map<string, Arc[]>
  outputs: Map<string, Arc[]>
  /** The state before anything has run */
  start: RunState
  names: Map<string, string>
  baseNames: Map<string, string>
  abbreviations: Map<string, { node: string; value?: number }>
}

export interface RunState {
  /** Tokens or balances */
  amounts: Map<string, number>
  /** Given and calculated numbers */
  values: Map<string, number>
  /** Recorded transactions */
  done: Set<string>
}

/** What happened, as a sentence. Without a state nothing has changed. */
export interface RunResult {
  state?: RunState
  news: string
}

const ROLES = new Set(['Transition', 'Transaction', 'Function'])
const ACCOUNT_TYPES = ['Asset', 'Liability', 'Equity', 'Revenue', 'Expense'] as const
const CREDIT_TYPES: AccountType[] = ['Liability', 'Equity', 'Revenue']

// Without rounding 0.3 − 0.1 − 0.2 isn't 0
const round = (n: number): number => Math.round(n * 100) / 100

const numberOf = (text: string | undefined): number | undefined => {
  const value = parseFloat(text ?? '')
  return Number.isFinite(value) ? value : undefined
}

const needs = (model: RunModel, process: string): Map<string, number> => {
  const needed = new Map<string, number>()
  for (const { place, weight } of model.inputs.get(process) ?? [])
    needed.set(place, (needed.get(place) ?? 0) + weight)
  return needed
}

/**
 * Finds the processes that can be run.
 *
 * @param times how often everything that goes in is enough
 * @return null if the graph has no processes
 */
export function buildRunModel(
  graph: Pick<CnlGraphData, 'nodes' | 'edges' | 'attributes' | 'abbreviations'>,
  times = 1
): RunModel | null {
  const roles = new Set(graph.nodes.map((n) => n.role))
  const kind: RunKind = roles.has('Transaction') ? 'money' : roles.has('Function') ? 'numbers' : 'amounts'
  const attribute = (node: string, name: string) =>
    graph.attributes.find((a) => a.source_id === node && !a.negated && a.name.toLowerCase() === name)?.value
  const arcsOf = (node: string, name: string): Arc[] =>
    graph.edges
      .filter((e) => e.source_id === node && e.name === name && !e.negated)
      .map((e) => ({ place: e.target_id, weight: e.weight }))

  const model: RunModel = {
    kind,
    processes: [],
    places: new Set(),
    accountTypes: new Map(),
    creditAccounts: new Set(),
    formulas: new Map(),
    inputs: new Map(),
    outputs: new Map(),
    start: { amounts: new Map(), values: new Map(), done: new Set() },
    names: new Map(graph.nodes.map((n) => [n.id, n.name])),
    baseNames: new Map(graph.nodes.map((n) => [n.id, n.base_name])),
    abbreviations: new Map(
      Object.entries(graph.abbreviations).map(([short, { nodeId, fullName }]) => [
        short,
        { node: nodeId, value: numberOf(attribute(nodeId, fullName.toLowerCase())) }
      ])
    )
  }
  for (const node of graph.nodes) {
    if (!ROLES.has(node.role) || (kind === 'money' && node.role !== 'Transaction')) continue
    const inputs = arcsOf(node.id, 'has prior_state')
    const outputs = arcsOf(node.id, 'has post_state')
    if (inputs.length + outputs.length === 0) continue
    model.processes.push(node.id)
    model.inputs.set(node.id, inputs)
    model.outputs.set(node.id, outputs)
    if (node.role === 'Function') model.formulas.set(node.id, attribute(node.id, 'definition') ?? '')
    for (const { place } of [...inputs, ...outputs]) model.places.add(place)
  }
  if (model.processes.length === 0) return null

  const { amounts, values } = model.start
  if (kind === 'money') {
    // "# Cash [Asset]" is stored as a link from Cash to Asset
    for (const edge of graph.edges) {
      const type = ACCOUNT_TYPES.find((t) => t === model.baseNames.get(edge.target_id))
      if (!type || edge.negated || !['is_a', 'instance_of', 'member_of'].includes(edge.name)) continue
      model.accountTypes.set(edge.source_id, type)
      if (CREDIT_TYPES.includes(type)) model.creditAccounts.add(edge.source_id)
    }
    for (const { id } of graph.nodes) {
      const balance = numberOf(attribute(id, 'balance'))
      // Also accounts without transactions, which belong to the totals
      if (balance !== undefined || model.places.has(id)) amounts.set(id, balance ?? 0)
    }
    return model
  }
  const calculated = new Set([...model.formulas.keys()].flatMap((f) => model.outputs.get(f)!.map((a) => a.place)))
  if (kind === 'numbers')
    for (const place of model.places) {
      const value = numberOf(attribute(place, 'value'))
      if (value !== undefined && !calculated.has(place)) values.set(place, value)
    }
  // Enough for each process that uses things up
  for (const place of model.places) amounts.set(place, values.has(place) ? 1 : 0)
  const users = model.processes.filter((p) => !model.formulas.has(p))
  for (const process of users)
    for (const { place, weight } of model.inputs.get(process)!)
      if (!calculated.has(place)) amounts.set(place, Math.max(amounts.get(place)!, weight * times))
  // Nothing that a process makes is there yet: an egg has to hatch before there is a tadpole.
  // In a cycle that can't start in this way, everything that goes in is there.
  const fresh = new Map(amounts)
  for (const process of users) for (const { place } of model.outputs.get(process)!) fresh.set(place, 0)
  const state = { ...model.start, amounts: fresh }
  if (model.processes.some((p) => canRun(model, state, p))) model.start = state
  return model
}

/** Whether a process has everything that it needs. A recorded transaction can't be recorded again. */
export function canRun(model: RunModel, state: RunState, process: string): boolean {
  if (!model.inputs.has(process)) return false
  if (model.kind === 'money') return !state.done.has(process)
  const needed = needs(model, process)
  if (model.formulas.has(process))
    return !!model.formulas.get(process) && [...needed.keys()].every((place) => state.values.has(place))
  return needed.size > 0 && [...needed].every(([place, amount]) => (state.amounts.get(place) ?? 0) >= amount)
}

function move(model: RunModel, state: RunState, process: string): RunState {
  const amounts = new Map(state.amounts)
  for (const [arcs, sign] of [
    [model.inputs.get(process)!, -1],
    [model.outputs.get(process)!, 1]
  ] as const)
    for (const { place, weight } of arcs) {
      const isReversed = model.kind === 'money' && model.creditAccounts.has(place)
      amounts.set(place, round((amounts.get(place) ?? 0) + (isReversed ? -sign : sign) * weight))
    }
  return { ...state, amounts, done: new Set(state.done).add(process) }
}

/** Takes away the numbers that were calculated from this one, because they aren't right any more */
function forgetResults(model: RunModel, state: RunState, place: string): void {
  for (const process of model.formulas.keys()) {
    if (!model.inputs.get(process)!.some((a) => a.place === place)) continue
    for (const { place: result } of model.outputs.get(process)!) {
      if (!state.values.delete(result)) continue
      state.amounts.set(result, 0)
      forgetResults(model, state, result)
    }
  }
}

async function calculate(model: RunModel, state: RunState, process: string): Promise<RunResult> {
  const name = model.names.get(process)
  const formula = model.formulas.get(process)
  if (!formula) return { news: `“${name}” has no formula. Write one, such as “definition: a + b;”.` }
  const inputs = [...needs(model, process).keys()]
  const missing = inputs.filter((place) => !state.values.has(place)).map((place) => model.names.get(place))
  if (missing.length > 0) return { news: `“${name}” can’t calculate yet. It needs a number for ${missing.join(' and ')}.` }
  const scope: Record<string, number> = {}
  for (const place of inputs) scope[model.baseNames.get(place)!] = scope[place] = state.values.get(place)!
  for (const [short, { node, value }] of model.abbreviations) {
    const known = state.values.get(node) ?? value
    if (known !== undefined) scope[short] = known
  }
  const { value, error } = await evaluateExpression(formula, scope)
  if (value === null || !Number.isFinite(value))
    return { news: `“${name}” can’t calculate ${formula}. ${(error ?? 'The result isn’t a number').replace(/^Error: /, '')}.` }
  const next = { ...state, amounts: new Map(state.amounts), values: new Map(state.values) }
  const results = model.outputs.get(process)!.map((a) => a.place)
  for (const place of results) {
    if (next.values.get(place) !== value) forgetResults(model, next, place)
    next.values.set(place, value)
    next.amounts.set(place, 1)
  }
  return {
    state: next,
    news: `“${name}” ran: ${[...results.map((p) => model.names.get(p)), showNumber(value)].join(' = ')}.`
  }
}

export const showNumber = (value: number): string => String(Number(value.toFixed(4)))

/** Runs a process once, or tells why it can't run. */
export async function runOnce(model: RunModel, state: RunState, process: string): Promise<RunResult> {
  const name = model.names.get(process)
  if (model.formulas.has(process)) return await calculate(model, state, process)
  if (canRun(model, state, process)) {
    const next = move(model, state, process)
    if (model.kind === 'money')
      return { state: next, news: `“${name}” is recorded (${next.done.size} of ${model.processes.length}).` }
    const made = model.outputs.get(process)!.map((a) => `${a.weight} ${model.names.get(a.place)}`)
    return { state: next, news: `“${name}” ran${made.length > 0 ? ` and made ${made.join(', ')}` : ''}.` }
  }
  if (model.kind === 'money') return { news: `“${name}” is already recorded.` }
  const needed = needs(model, process)
  if (needed.size === 0) return { news: `Nothing goes into “${name}” yet, so it can’t run.` }
  const missing = [...needed]
    .filter(([place, amount]) => (state.amounts.get(place) ?? 0) < amount)
    .map(([place, amount]) => `${amount} ${model.names.get(place)} (there is ${state.amounts.get(place) || 'none'})`)
  return { news: `“${name}” can’t run. It needs ${missing.join(' and ')}.` }
}

/** The state after all transactions */
export const recordAll = (model: RunModel): RunState =>
  model.processes.reduce((state, process) => move(model, state, process), model.start)

/** Records all transactions, or calculates everything that can be calculated. */
export async function runAll(model: RunModel, state: RunState): Promise<RunResult> {
  if (model.kind === 'money') return { state: recordAll(model), news: 'All transactions are recorded.' }
  let now = state
  let waiting = [...model.formulas.keys()]
  // A function can only calculate after the ones that it depends on
  while (waiting.length > 0) {
    const ready = waiting.filter(
      (p) =>
        canRun(model, now, p) &&
        !waiting.some(
          (other) =>
            other !== p &&
            model.outputs.get(other)!.some((out) => model.inputs.get(p)!.some((a) => a.place === out.place))
        )
    )
    if (ready.length === 0) {
      const { news } = await runOnce(model, now, waiting.find((p) => !canRun(model, now, p)) ?? waiting[0])
      return { state: now, news }
    }
    for (const process of ready) {
      const result = await runOnce(model, now, process)
      if (!result.state) return { state: now, news: result.news }
      now = result.state
    }
    waiting = waiting.filter((p) => !ready.includes(p))
  }
  return { state: now, news: 'Everything is calculated.' }
}

/** Adds as much of a thing as one run of a process needs. Numbers grow by 1. */
export function addMore(model: RunModel, state: RunState, place: string): RunResult {
  const name = model.names.get(place)
  if (model.kind === 'money')
    return { news: `Money comes into “${name}” only by a transaction. Tap a transaction to record it.` }
  const maker = [...model.formulas.keys()].find((f) => model.outputs.get(f)!.some((a) => a.place === place))
  if (maker) return { news: `“${name}” is calculated. Tap “${model.names.get(maker)}” to calculate it.` }
  const amounts = new Map(state.amounts)
  const isNumber =
    state.values.has(place) ||
    [...model.formulas.keys()].some((f) => model.inputs.get(f)!.some((a) => a.place === place))
  if (isNumber) {
    const value = Number(((state.values.get(place) ?? 0) + 1).toFixed(10))
    const next = { ...state, amounts: amounts.set(place, 1), values: new Map(state.values).set(place, value) }
    forgetResults(model, next, place)
    return { state: next, news: `${name} is now ${showNumber(value)}.` }
  }
  const more = Math.max(
    0,
    ...[...model.inputs.values()].flat().filter((a) => a.place === place).map((a) => a.weight)
  )
  amounts.set(place, round((amounts.get(place) ?? 0) + (more || 1)))
  return { state: { ...state, amounts }, news: `Now there is ${amounts.get(place)} ${name}.` }
}
