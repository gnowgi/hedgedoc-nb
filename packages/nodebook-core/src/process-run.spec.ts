/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { beforeAll, describe, expect, it } from 'vitest'
import { getOperationsFromCnl } from './cnl-parser'
import { evaluateExpression } from './nodebook-evaluator'
import { operationsToGraph } from './operations-to-graph'
import { addMore, buildRunModel, canRun, recordAll, runAll, runOnce } from './process-run'
import type { RunState } from './process-run'

const modelOf = (text: string, times?: number) => buildRunModel(operationsToGraph(getOperationsFromCnl(text)), times)
const start = (text: string) => {
  const model = modelOf(text)!
  const run = async (state: RunState, ...processes: string[]) => {
    for (const process of processes) {
      const result = await runOnce(model, state, process)
      if (!result.state) throw new Error(result.news)
      state = result.state
    }
    return state
  }
  return { model, first: model.start, run }
}
const amounts = (state: RunState) => Object.fromEntries(state.amounts)
const values = (state: RunState) => Object.fromEntries(state.values)

describe('running a process', () => {
  it('uses what goes in and makes what comes out, until something is missing', async () => {
    const { model, first, run } = start(
      '# Burning [Transition]\n<input> 2 Hydrogen;\n<input> Oxygen;\n<output> 2 Water;'
    )
    expect(amounts(first)).toEqual({ hydrogen: 2, oxygen: 1, water: 0 })
    const burnt = await run(first, 'burning')
    expect(amounts(burnt)).toEqual({ hydrogen: 0, oxygen: 0, water: 2 })
    expect(await runOnce(model, burnt, 'burning')).toEqual({
      news: '“Burning” can’t run. It needs 2 Hydrogen (there is none) and 1 Oxygen (there is none).'
    })
  })
  it('goes round in a cycle', async () => {
    const { first, run } = start(
      '# Evaporation [Transition]\n<input> Water;\n<output> Vapour;\n\n# Rain [Transition]\n<input> Vapour;\n<output> Water;'
    )
    expect(amounts(await run(first, 'evaporation', 'rain', 'evaporation', 'rain'))).toEqual(amounts(first))
  })
  it('goes through a life cycle in order', async () => {
    const { model, first, run } = start(
      '# Hatching [Transition]\n<input> Egg;\n<output> Tadpole;\n\n# Metamorphosis [Transition]\n<input> Tadpole;\n<output> Frog;'
    )
    expect(amounts(first)).toEqual({ egg: 1, tadpole: 0, frog: 0 })
    expect(canRun(model, first, 'metamorphosis')).toBe(false)
    expect(amounts(await run(first, 'hatching', 'metamorphosis'))).toEqual({ egg: 0, tadpole: 0, frog: 1 })
  })
  it('adds enough for one more run', async () => {
    const { model, first, run } = start('# Burning [Transition]\n<input> 2 Hydrogen;\n<output> Water;')
    const more = addMore(model, first, 'hydrogen')
    expect(more.news).toBe('Now there is 4 Hydrogen.')
    expect(amounts(await run(more.state!, 'burning', 'burning'))).toEqual({ hydrogen: 0, water: 2 })
    expect(addMore(model, first, 'water').state!.amounts.get('water')).toBe(1)
  })
  it('starts with enough for several runs', () =>
    expect(amounts(modelOf('# Burning [Transition]\n<input> 2 Wood;\n<output> Ash;', 3)!.start)).toEqual({
      wood: 6,
      ash: 0
    }))
  it('counts decimals exactly', async () => {
    const { first, run } = start('# Mix [Transition]\n<input> 0.1 Salt;\n<output> Soup;')
    const state = await run({ ...first, amounts: new Map([['salt', 0.3]]) }, 'mix', 'mix', 'mix')
    expect(state.amounts.get('salt')).toBe(0)
  })
  it('explains a process without input', async () => {
    const { model, first } = start('# Spring [Transition]\n<output> Water;')
    expect((await runOnce(model, first, 'spring')).news).toBe('Nothing goes into “Spring” yet, so it can’t run.')
  })
  it('finds nothing to run in other graphs', () => expect(modelOf('# Whale [class]\n<eats> Krill;')).toBeNull())
})

describe('recording transactions', () => {
  const LEDGER =
    '# Cash [Asset]\nbalance: 1000;\n\n# Buy [Transaction]\n<credit> 50.10 Cash;\n<debit> 50.10 Supplies;\n\n# Sell [Transaction]\n<credit> 80 Sales;\n<debit> 80 Cash;'
  it('records each transaction once', async () => {
    const { model, first, run } = start(LEDGER)
    expect(amounts(first)).toEqual({ cash: 1000, supply: 0, sale: 0 })
    const bought = await run(first, 'buy')
    expect(amounts(bought)).toEqual({ cash: 949.9, supply: 50.1, sale: 0 })
    expect(await runOnce(model, bought, 'buy')).toEqual({ news: '“Buy” is already recorded.' })
    expect(await run(bought, 'sell')).toEqual(recordAll(model))
  })
  it('does not invent money', () => {
    const { model, first } = start(LEDGER)
    expect(addMore(model, first, 'cash').state).toBeUndefined()
  })
  it('keeps assets equal to what is owed, owned and earned', () => {
    const text =
      '# Cash [Asset]\n\n# Loan [Liability]\n\n# Capital [Equity]\n\n# Sales [Revenue]\n\n# Rent [Expense]\n\n# t1 [Transaction]\n<credit> 100 Loan;\n<debit> 100 Cash;\n\n# t2 [Transaction]\n<credit> 50 Capital;\n<debit> 50 Cash;\n\n# t3 [Transaction]\n<credit> 30 Sales;\n<debit> 30 Cash;\n\n# t4 [Transaction]\n<credit> 20 Cash;\n<debit> 20 Rent;\n\n# t5 [Transaction]\n<credit> 40 Cash;\n<debit> 40 Loan;'
    expect(amounts(recordAll(modelOf(text)!))).toEqual({ cash: 120, loan: 60, capital: 50, sale: 30, rent: 20 })
  })
  it('records a transaction that overdraws an account', async () => {
    const { first, run } = start('# Loan [Transaction]\n<credit> 5 Bank;\n<debit> 5 Cash;')
    expect(amounts(await run(first, 'loan'))).toEqual({ bank: -5, cash: 5 })
  })
})

describe('calculating', () => {
  // Loading the math library can take a while on a busy computer
  beforeAll(async () => void (await evaluateExpression('1', {})), 30000)

  const TEXT =
    '# a\nvalue: 3;\n\n# b\nvalue: 4;\n\n# double [Function]\n<input> sum;\n<input> a;\n<output> result;\ndefinition: sum * 2 + a;\n\n# add [Function]\n<input> a;\n<input> b;\n<output> sum;\ndefinition: a + b;\n'
  it('calculates in the right order and keeps the numbers', async () => {
    const { model, first } = start(TEXT)
    const all = await runAll(model, first)
    expect(values(all.state!)).toEqual({ a: 3, b: 4, sum: 7, result: 17 })
    expect(all.news).toBe('Everything is calculated.')
  })
  it('tells which number is missing', async () => {
    const { model, first, run } = start(TEXT)
    expect((await runOnce(model, first, 'double')).news).toBe(
      '“double” can’t calculate yet. It needs a number for sum.'
    )
    expect(values(await run(first, 'add', 'double'))).toMatchObject({ result: 17 })
  })
  it('forgets results when a number changes', async () => {
    const { model, first } = start(TEXT)
    const { state } = await runAll(model, first)
    const changed = addMore(model, state!, 'b')
    expect(values(changed.state!)).toEqual({ a: 3, b: 5 })
    expect(values((await runAll(model, changed.state!)).state!)).toMatchObject({ sum: 8, result: 19 })
    expect(addMore(model, state!, 'sum').state).toBeUndefined()
  })
  it('explains formulas that do not work', async () => {
    const bad = (definition: string) => {
      const { model, first } = start(`# a\nvalue: 0;\n\n# f [Function]\n<input> a;\n<output> b;\n${definition}`)
      return runOnce(model, first, 'f')
    }
    expect(await bad('definition: a + zebra;')).toEqual({
      news: '“f” can’t calculate a + zebra. Undefined symbol zebra.'
    })
    expect((await bad('definition: 1 / a;')).news).toContain('isn’t a number')
    expect((await bad('')).news).toContain('has no formula')
  })
  it('calculates what it can, and stops in a circle', async () => {
    const { model, first } = start(
      '# f [Function]\n<input> a;\n<output> b;\ndefinition: a;\n\n# g [Function]\n<input> b;\n<output> a;\ndefinition: b;'
    )
    expect((await runAll(model, first)).news).toContain('needs a number')
  })
})
