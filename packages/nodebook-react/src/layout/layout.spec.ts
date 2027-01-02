/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getOperationsFromCnl, operationsToGraph } from '@nodebook/core'
import { describe, expect, it } from 'vitest'
import { bendConclusions } from './bend'
import { findProblems, layoutGraph } from './layout'

const boxesOf = (text: string) => {
  const graph = operationsToGraph(getOperationsFromCnl(text))
  const ids = new Set(graph.nodes.map((n) => n.id))
  const nodes = graph.nodes.map((n) => {
    const facts = graph.attributes.filter((a) => a.source_id === n.id)
    const longest = Math.max(n.name.length, ...facts.map((a) => a.name.length + a.value.length + 2))
    return {
      id: n.id,
      w: Math.min(longest, 34) * 8.5 + 32,
      h: (facts.length > 0 ? facts.length + 2 : 1) * 22 + 20
    }
  })
  const links = [...new Map(graph.edges.map((e) => [e.id, e])).values()]
    .filter((e) => ids.has(e.source_id) && ids.has(e.target_id))
    .map((e) => ({
      id: e.id,
      source: e.source_id,
      target: e.target_id,
      w: Math.min(e.name.length, 26) * 7.5 + 8,
      h: 24
    }))
  return { nodes, links }
}

describe('layoutGraph', () => {
  it('gives the same picture for the same graph', async () => {
    const { nodes, links } = boxesOf('# A\n<eats> B;\n<likes> C;\n# B\n<eats> C;\n# D\n<eats> A;')
    expect([...(await layoutGraph(nodes, links))]).toEqual([...(await layoutGraph(nodes, links))])
  })

  it('works without nodes, without links and with a link to itself', async () => {
    expect((await layoutGraph([], [])).size).toBe(0)
    const loop = boxesOf('# A\n<likes> A;\n# B')
    const positions = await layoutGraph(loop.nodes, loop.links)
    expect(findProblems(loop.nodes, loop.links, positions)).toEqual({ unreadable: 0, crossings: 0 })
  })

  it('keeps the graphs of the seed notes readable', async () => {
    const folder = join(__dirname, '../../../../docker/seed-content')
    const texts = readdirSync(folder)
      .filter((f) => f.endsWith('.md'))
      .flatMap((f) =>
        [
          ...readFileSync(join(folder, f), 'utf8').matchAll(/^```nodeBook[ \t]*\n([\s\S]*?)^```/gim)
        ].map((m) => [f, m[1]])
      )
    const bad: string[] = []
    let slowest = 0
    for (const [file, text] of texts) {
      const { nodes, links } = boxesOf(text)
      const start = performance.now()
      const positions = await layoutGraph(nodes, links)
      slowest = Math.max(slowest, performance.now() - start)
      const { unreadable } = findProblems(nodes, links, positions)
      if (unreadable > 0)
        bad.push(`${file}: ${nodes.length} nodes, ${links.length} links, ${unreadable} problems`)
    }
    console.log('slowest', slowest, bad)
    expect(bad.length).toBeLessThan(texts.length * 0.1)
  }, 60000)
})

describe('bendConclusions', () => {
  const box = (id: string) => ({ id, w: 80, h: 44 })
  const arrow = (id: string, source: string, target: string) => ({
    id,
    source,
    target,
    w: 70,
    h: 20
  })

  it('leads around a node in the middle', () => {
    const row = new Map(['a', 'b', 'c'].map((id, i) => [id, { x: i * 200, y: 0 }]))
    const bends = bendConclusions(
      ['a', 'b', 'c'].map(box),
      [arrow('ab', 'a', 'b'), arrow('bc', 'b', 'c')],
      [arrow('ac', 'a', 'c')],
      row
    )
    // The label is half as far from the line as the bend
    expect(Math.abs(bends.get('ac')!) / 2).toBeGreaterThan(22 + 10)
  })

  it('keeps the label of an arrow back away from the label of the arrow', () => {
    const column = new Map([
      ['a', { x: 0, y: 0 }],
      ['b', { x: 0, y: 200 }]
    ])
    const bends = bendConclusions(
      ['a', 'b'].map(box),
      [arrow('ab', 'a', 'b')],
      [arrow('ba', 'b', 'a')],
      column
    )
    expect(Math.abs(bends.get('ba')!) / 2).toBeGreaterThan(70)
  })
})
