/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findProblems } from './layout'
import { getOperationsFromCnl, operationsToGraph } from '@nodebook/core'
import { layoutProcess } from './process-layout'
import { INPUT, onlyTypes, OUTPUT, packGroup } from './process-map'

const buildView = (text: string) => {
  const graph = operationsToGraph(getOperationsFromCnl(text))
  return { ...graph, types: onlyTypes(text, graph.nodes) }
}

const WIDE = { width: 790, height: 520 }
const TALL = { width: 295, height: 395 }

/** About the sizes that the canvas measures in the browser */
function partsOf(text: string, isTall: boolean) {
  const view = buildView(text)
  const shown = view.nodes.filter((n) => !view.types.has(n.id))
  const arcs = view.edges.filter((e) => e.name === INPUT || e.name === OUTPUT)
  const processes = new Set(arcs.map((e) => e.source_id))
  const nodes = shown.map((n) => {
    if (!processes.has(n.id)) return { id: n.id, w: n.name.length * 8.5 + 24, h: 57 }
    const w = Math.max(...n.name.split(' ').map((word) => word.length)) * 8.5
    return isTall
      ? { id: n.id, w: 62 + w, h: 45, dx: (w + 10) / 2, dy: 0 }
      : { id: n.id, w, h: 105, dx: 0, dy: 26 }
  })
  const links = view.edges
    .filter((e) => !view.types.has(e.target_id))
    .map((e) => ({
      id: e.id,
      source: e.name === INPUT ? e.target_id : e.source_id,
      target: e.name === INPUT ? e.source_id : e.target_id,
      w: e.weight === 1 ? 0 : 26,
      h: e.weight === 1 ? 0 : 24
    }))
  const groups = new Map<string, string[]>()
  const placed = new Set<string>()
  for (const e of arcs) {
    if (placed.has(e.target_id) || processes.has(e.target_id)) continue
    placed.add(e.target_id)
    const id = `${e.name}:${e.source_id}`
    groups.set(id, [...(groups.get(id) ?? []), e.target_id])
  }
  return { nodes, links, groups: [...groups].map(([id, members]) => ({ id, members })) }
}

const folder = join(__dirname, '../../../../docker/seed-content')
const textsOf = (file: string) =>
  [...readFileSync(join(folder, file), 'utf8').matchAll(/^```nodeBook[ \t]*\n([\s\S]*?)^```/gim)]
    .map((m) => m[1])
    .filter((text) => buildView(text).edges.some((e) => e.name === INPUT))

describe('layoutProcess', () => {
  it('draws a small process in the direction of reading, with straight links', async () => {
    const { nodes, links, groups } = partsOf(
      '# Hatching [Transition]\n<input> Egg;\n<output> Tadpole;',
      false
    )
    const at = await layoutProcess(nodes, links, groups, WIDE)
    expect(at.get('egg')!.x).toBeLessThan(at.get('hatching')!.x)
    expect(at.get('hatching')!.x).toBeLessThan(at.get('tadpole')!.x)
    expect(at.get('egg')!.y).toBeCloseTo(at.get('hatching')!.y)
    expect(at.get('egg')!.y).toBeCloseTo(at.get('tadpole')!.y)
  })

  it.each([
    ['wide', WIDE, 0.5],
    ['tall', TALL, 0.25]
  ] as const)(
    'keeps the Krebs cycle readable on a %s screen',
    async (_name, screen, least) => {
      const { nodes, links, groups } = partsOf(textsOf('Krebs-Cycle.md')[1], screen === TALL)
      const at = await layoutProcess(nodes, links, groups, screen)
      const frames = groups.map((g) => {
        const members = g.members.map((m) => nodes.find((n) => n.id === m)!)
        const { w, h } = packGroup(members, screen === TALL)
        return { ...at.get(g.id)!, w, h }
      })
      const all = [...nodes.map((n) => ({ ...at.get(n.id)!, w: n.w, h: n.h })), ...frames]
      const width =
        Math.max(...all.map((b) => b.x + b.w / 2)) - Math.min(...all.map((b) => b.x - b.w / 2))
      const height =
        Math.max(...all.map((b) => b.y + b.h / 2)) - Math.min(...all.map((b) => b.y - b.h / 2))
      const zoom = Math.min(screen.width / width, screen.height / height)
      expect(zoom).toBeGreaterThan(least)
      expect(findProblems(nodes, links, at).unreadable).toBeLessThanOrEqual(10)
      expect(await layoutProcess(nodes, links, groups, screen)).toEqual(at)
    },
    60000
  )

  it('places every process map of the seed notes', async () => {
    for (const file of readdirSync(folder).filter((f) => f.endsWith('.md'))) {
      for (const text of textsOf(file)) {
        const { nodes, links, groups } = partsOf(text, false)
        const at = await layoutProcess(nodes, links, groups, WIDE)
        expect([...nodes, ...groups].filter(({ id }) => !at.has(id))).toEqual([])
      }
    }
  }, 60000)
})
