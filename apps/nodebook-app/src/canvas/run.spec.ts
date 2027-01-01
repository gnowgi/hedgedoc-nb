/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { describe, expect, it } from 'vitest'
import { addMore, processesOf, runOnce, startAmounts } from './run'
import { EXAMPLES } from './examples'
import { buildView } from './view'

const start = (text: string) => {
  const model = processesOf(buildView(text, {}))!
  return {
    model,
    amounts: startAmounts(model),
    run: (a: Map<string, number>, p: string) => runOnce(model, a, p, (id) => id)
  }
}

describe('running a process', () => {
  it('uses what goes in and makes what comes out, until something is missing', () => {
    const { amounts, run } = start(
      '# Burning [Transition]\n<input> 2 Hydrogen;\n<input> Oxygen;\n<output> 2 Water;'
    )
    expect(Object.fromEntries(amounts)).toEqual({ hydrogen: 2, oxygen: 1, water: 0 })
    const first = run(amounts, 'burning')
    if (!('amounts' in first)) throw new Error(first.problem)
    expect(Object.fromEntries(first.amounts)).toEqual({ hydrogen: 0, oxygen: 0, water: 2 })
    expect(run(first.amounts, 'burning')).toEqual({
      problem:
        '“burning” can’t run. It needs 2 hydrogen (there is none) and 1 oxygen (there is none).'
    })
  })
  it('goes round in a cycle', () => {
    const { amounts, run } = start(
      '# Evaporation [Transition]\n<input> Water;\n<output> Vapour;\n\n# Rain [Transition]\n<input> Vapour;\n<output> Water;'
    )
    let now = amounts
    for (const process of ['evaporation', 'rain', 'evaporation', 'rain']) {
      const result = run(now, process)
      if (!('amounts' in result)) throw new Error(result.problem)
      now = result.amounts
    }
    expect(now).toEqual(amounts)
  })
  it('goes through a life cycle in order', () => {
    const { amounts, run } = start(EXAMPLES.find((e) => e.name.includes('life cycle'))!.text)
    expect(Object.fromEntries(amounts)).toEqual({ egg: 1, tadpole: 0, adult_frog: 0 })
    expect(run(amounts, 'metamorphosis')).toHaveProperty('problem')
    const hatched = run(amounts, 'hatching') as { amounts: Map<string, number> }
    const grown = run(hatched.amounts, 'metamorphosis') as { amounts: Map<string, number> }
    expect(Object.fromEntries(grown.amounts)).toEqual({ egg: 0, tadpole: 0, adult_frog: 1 })
  })
  it('runs as often as there is enough', () => {
    const { model, amounts, run } = start(
      '# Hatching [Transition]\n<input> Egg;\n<output> Tadpole;'
    )
    let now = addMore(model, addMore(model, amounts, 'egg'), 'egg')
    for (let i = 0; i < 3; i++)
      now = (run(now, 'hatching') as { amounts: Map<string, number> }).amounts
    expect(Object.fromEntries(now)).toEqual({ egg: 0, tadpole: 3 })
    expect(run(now, 'hatching')).toHaveProperty('problem')
  })
  it('adds enough for one more run', () => {
    const { model, amounts } = start('# Burning [Transition]\n<input> 2 Hydrogen;\n<output> Water;')
    expect(addMore(model, amounts, 'hydrogen').get('hydrogen')).toBe(4)
    expect(addMore(model, amounts, 'water').get('water')).toBe(1)
  })
  it('counts decimals exactly', () => {
    const { run } = start('# Mix [Transition]\n<input> 0.1 Salt;\n<output> Soup;')
    let now = new Map([['salt', 0.3]])
    for (let i = 0; i < 3; i++) {
      const result = run(now, 'mix')
      if (!('amounts' in result)) throw new Error(result.problem)
      now = result.amounts
    }
    expect(now.get('salt')).toBe(0)
  })
  it('explains a process without input', () =>
    expect(start('# Spring [Transition]\n<output> Water;').run(new Map(), 'spring')).toEqual({
      problem: 'Nothing goes into “spring” yet, so it can’t run.'
    }))
  it('finds nothing to run in other graphs', () => {
    expect(processesOf(buildView('# Whale [class]\n<eats> Krill;', {}))).toBeNull()
    expect(
      processesOf(buildView('# Sale [Transaction]\n<debit> 5 Cash;\n<credit> 5 Shop;', {}))
    ).toBeNull()
  })
})
