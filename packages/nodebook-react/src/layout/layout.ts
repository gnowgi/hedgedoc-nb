/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import ELK from 'elkjs/lib/elk.bundled.js'
import { compact, compactCost, MOST_BOXES, prepareJudge, READABLE_ZOOM } from './compact'
import { rectAt } from './geometry'
import type { Box, Link, Positions } from './geometry'

export { findProblems, PARALLEL_STEP } from './geometry'
export type { Box, Link, Point, Positions, Problems } from './geometry'

const elk = new ELK()

const SCALES = [1, 1.2, 1.45, 1.75, 2.1]
const SPACING = {
  'elk.spacing.nodeNode': '60',
  'elk.spacing.componentComponent': '80',
  'elk.layered.spacing.nodeNodeBetweenLayers': '70',
  'elk.aspectRatio': '1.5',
  'elk.randomSeed': '1'
}

/** Places the nodes in layers, so that the links point in one direction */
export async function draftLayered(
  nodes: Box[],
  links: Link[],
  direction: string
): Promise<Positions> {
  const result = await elk.layout({
    id: 'root',
    layoutOptions: { ...SPACING, 'elk.algorithm': 'layered', 'elk.direction': direction },
    children: nodes.map((n) => ({ id: 'n:' + n.id, width: n.w, height: n.h })),
    edges: links
      .filter((l) => l.source !== l.target)
      .map((l, i) => ({
        id: `e:${i}`,
        sources: ['n:' + l.source],
        targets: ['n:' + l.target],
        labels: l.w > 0 ? [{ text: '-', width: l.w, height: l.h }] : []
      }))
  })
  return new Map(
    result.children!.map((c) => [
      c.id.slice(2),
      { x: c.x! + c.width! / 2, y: c.y! + c.height! / 2 }
    ])
  )
}

/**
 * Spreads a graph out so that all names and relations can be read.
 *
 * Several layouts are drafted and the most readable one wins, after small corrections. Nothing is random: the same
 * graph always gets the same picture.
 *
 * @param screen the space for the drawing
 */
export async function layoutGraph(
  nodes: Box[],
  links: Link[],
  screen = { width: 790, height: 520 }
): Promise<Positions> {
  const aspect = screen.width / screen.height
  if (nodes.length === 0) return new Map()
  const layered = await Promise.all(
    ['RIGHT', 'DOWN'].map((direction) => draftLayered(nodes, links, direction))
  )
  const relaxed =
    nodes.length <= MOST_BOXES ? layered.map((start) => relax(nodes, links, start)) : []
  const alone = new Map(nodes.map((n) => [n.id, { offsets: new Map([[n.id, { x: 0, y: 0 }]]) }]))
  const judge = prepareJudge(nodes, alone, nodes, links, (id) => id, false)
  const costOf = (positions: Positions): number => judge(positions).problems
  const places = arrange(
    nodes,
    [...relaxed, ...relaxed.map(turn), ...layered],
    costOf,
    aspect,
    links.length + nodes.length
  )
  if (nodes.length > MOST_BOXES || screen.width / sizeOf(nodes, places, aspect) >= READABLE_ZOOM)
    return places
  const cost = compactCost(nodes, judge, screen)
  return compact(nodes, links, [places], layered, cost, links.length + nodes.length)
}

/**
 * Takes the best of the drafts, at the scale that suits it, and corrects it.
 *
 * @param effort how long it takes to find the cost of a drawing: the number of nodes and links
 * @param sizePerProblem how much wider a drawing may be to have one problem less
 */
export function arrange(
  nodes: Box[],
  drafts: Positions[],
  costOf: (positions: Positions) => number,
  aspect: number,
  effort: number,
  sizePerProblem = 250
): Positions {
  let best: { positions: Positions; cost: number; total: number } | undefined
  for (const draft of drafts) {
    for (const scale of SCALES) {
      const positions: Positions = new Map(
        [...draft].map(([id, p]) => [id, { x: p.x * scale, y: p.y * scale }])
      )
      const cost = costOf(positions)
      const total = cost + sizeOf(nodes, positions, aspect) / sizePerProblem
      if (!best || total < best.total) best = { positions, cost, total }
      if (cost === 0) break
    }
  }
  return best!.cost > 0
    ? improve(nodes, best!.positions, costOf, Math.floor(6e6 / effort ** 2))
    : best!.positions
}

/**
 * Moves the nodes until their distances match the number and length of the links between them, so that related things
 * come close to each other ("stress majorization").
 */
export function relax(
  nodes: Box[],
  links: Link[],
  start: Positions,
  lengthOf = (a: Box, b: Box, l: Link): number =>
    Math.max(150, (a.w + b.w) * 0.4 + l.w * 0.9 + 40, (a.h + b.h) * 0.5 + l.h + 40)
): Positions {
  const count = nodes.length
  const index = new Map(nodes.map((n, i) => [n.id, i]))
  const wanted = nodes.map((_, i) => nodes.map((_, k) => (i === k ? 0 : Infinity)))
  for (const l of links) {
    const a = index.get(l.source)!
    const b = index.get(l.target)!
    if (a === b) continue
    const length = lengthOf(nodes[a], nodes[b], l)
    wanted[a][b] = wanted[b][a] = Math.max(length, wanted[a][b] === Infinity ? 0 : wanted[a][b])
  }
  for (let via = 0; via < count; via++)
    for (let i = 0; i < count; i++)
      for (let k = 0; k < count; k++)
        wanted[i][k] = Math.min(wanted[i][k], wanted[i][via] + wanted[via][k])
  const longest = Math.max(200, ...wanted.flat().filter(Number.isFinite))

  let places = nodes.map((n) => start.get(n.id)!)
  for (let round = 0; round < 80; round++) {
    places = places.map((own, i) => {
      let x = 0
      let y = 0
      let total = 0
      places.forEach((other, k) => {
        if (i === k) return
        const isRelated = wanted[i][k] !== Infinity
        const distance = isRelated ? wanted[i][k] : longest * 0.9
        const weight = (isRelated ? 1 : 0.3) / (distance * distance)
        const now = Math.hypot(own.x - other.x, own.y - other.y) || 1
        x += weight * (other.x + ((own.x - other.x) * distance) / now)
        y += weight * (other.y + ((own.y - other.y) * distance) / now)
        total += weight
      })
      return total === 0 ? own : { x: x / total, y: y / total }
    })
  }
  return new Map(nodes.map((n, i) => [n.id, places[i]]))
}

/** The same drawing on its side: some graphs fit better on tall screens, others on wide ones */
export const turn = (positions: Positions): Positions =>
  new Map([...positions].map(([id, p]) => [id, { x: p.y, y: p.x }]))

/** Width that the drawing needs on a screen of this shape */
export function sizeOf(nodes: Box[], positions: Positions, aspect: number): number {
  const rects = nodes.map((n) => rectAt(positions.get(n.id)!, n.w, n.h, 0))
  const width = Math.max(...rects.map((r) => r.x2)) - Math.min(...rects.map((r) => r.x1))
  const height = Math.max(...rects.map((r) => r.y2)) - Math.min(...rects.map((r) => r.y1))
  return Math.max(width, height * aspect)
}

/**
 * Moves single nodes as long as that makes the drawing more readable.
 *
 * The number of tries is limited, not the time: a slow computer has to come to the same picture as a fast one.
 */
export function improve(
  nodes: Box[],
  start: Positions,
  costOf: (positions: Positions) => number,
  tries: number,
  { rounds = 4, steps = [60, 130, 240], swaps = false } = {}
): Positions {
  const positions = new Map(start)
  let left = tries
  let cost = costOf(positions)
  for (let round = 0; round < rounds && cost > 0; round++) {
    const before = cost
    for (const { id } of nodes) {
      const origin = positions.get(id)!
      let choice = origin
      for (const distance of steps) {
        for (let direction = 0; direction < 8; direction++) {
          const angle = (direction * Math.PI) / 4
          const option = {
            x: origin.x + Math.cos(angle) * distance,
            y: origin.y + Math.sin(angle) * distance
          }
          positions.set(id, option)
          const optionCost = costOf(positions) + distance / 1000
          if (optionCost < cost - 0.05) {
            cost = optionCost
            choice = option
          }
        }
      }
      positions.set(id, choice)
      cost = costOf(positions)
      left -= 8 * steps.length
      if (left <= 0) return positions
    }
    for (let i = 0; swaps && i < nodes.length; i++) {
      for (let k = i + 1; k < nodes.length; k++) {
        const [a, b] = [positions.get(nodes[i].id)!, positions.get(nodes[k].id)!]
        positions.set(nodes[i].id, b).set(nodes[k].id, a)
        const swapped = costOf(positions)
        left--
        if (swapped < cost - 0.05) cost = swapped
        else positions.set(nodes[i].id, a).set(nodes[k].id, b)
      }
    }
    if (cost >= before) break
  }
  return positions
}
