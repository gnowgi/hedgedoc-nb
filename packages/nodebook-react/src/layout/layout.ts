/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import ELK from 'elkjs/lib/elk.bundled.js'
import { compact, compactCost, MOST_BOXES, prepareJudge, READABLE_ZOOM } from './compact'

export interface Box {
  id: string
  w: number
  h: number
  /** How far the middle of the box is from the point where links end, for example because of a name below */
  dx?: number
  dy?: number
}
export interface Link extends Box {
  source: string
  target: string
}
export interface Point {
  x: number
  y: number
}
export type Positions = Map<string, Point>

/** Distance between the curves of links that connect the same two nodes */
export const PARALLEL_STEP = 70
const GAP = 10

interface Rect {
  x1: number
  y1: number
  x2: number
  y2: number
}
const rectAt = (c: Point, w: number, h: number, pad: number): Rect => ({
  x1: c.x - w / 2 - pad,
  y1: c.y - h / 2 - pad,
  x2: c.x + w / 2 + pad,
  y2: c.y + h / 2 + pad
})
const middleOf = (b: Box, positions: Positions): Point => {
  const p = positions.get(b.id)!
  return { x: p.x + (b.dx ?? 0), y: p.y + (b.dy ?? 0) }
}
const overlaps = (a: Rect, b: Rect): boolean =>
  a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2

/** The part of the line from a to b that is inside the rectangle, as fractions of the line. */
function clip(a: Point, b: Point, r: Rect): [number, number] | undefined {
  let t0 = 0
  let t1 = 1
  const dx = b.x - a.x
  const dy = b.y - a.y
  for (const [p, q] of [
    [-dx, a.x - r.x1],
    [dx, r.x2 - a.x],
    [-dy, a.y - r.y1],
    [dy, r.y2 - a.y]
  ]) {
    if (p === 0) {
      if (q < 0) return undefined
    } else if (p < 0) t0 = Math.max(t0, q / p)
    else t1 = Math.min(t1, q / p)
  }
  return t0 < t1 ? [t0, t1] : undefined
}

const cross = (o: Point, a: Point, b: Point): number =>
  (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
const linesCross = (a: Point, b: Point, c: Point, d: Point): boolean =>
  cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0

export interface Problems {
  /** Things that make something unreadable: overlapping nodes or labels, and lines through nodes */
  unreadable: number
  crossings: number
}

/** Counts what is hard to read in a drawing with straight links and labels in the middle of them. */
export function findProblems(nodes: Box[], links: Link[], positions: Positions): Problems {
  const siblings = new Map<string, string[]>()
  const pairOf = (l: Link) => [l.source, l.target].sort().join('\n')
  for (const l of links) siblings.set(pairOf(l), [...(siblings.get(pairOf(l)) ?? []), l.id])
  const offsets = new Map(
    links.map((l) => {
      const all = siblings.get(pairOf(l))!
      return [l.id, ((all.indexOf(l.id) - (all.length - 1) / 2) * PARALLEL_STEP) / 2]
    })
  )
  return check(nodes, links, offsets, positions)
}

function check(
  nodes: Box[],
  links: Link[],
  offsets: Map<string, number>,
  positions: Positions
): Problems {
  const nodeRects = nodes.map((n) => ({
    id: n.id,
    rect: rectAt(middleOf(n, positions), n.w, n.h, GAP / 2)
  }))
  const rects = new Map(nodeRects.map((n) => [n.id, n.rect]))

  const drawn = links
    .filter((l) => l.source !== l.target)
    .map((l) => {
      const a = positions.get(l.source)!
      const b = positions.get(l.target)!
      const from = clip(a, b, rects.get(l.source)!)?.[1] ?? 0
      const to = clip(a, b, rects.get(l.target)!)?.[0] ?? 1
      const middle = (from + to) / 2
      const offset = offsets.get(l.id)!
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
      const side = l.source < l.target ? 1 : -1
      const label = {
        x: a.x + (b.x - a.x) * middle - ((b.y - a.y) / length) * offset * side,
        y: a.y + (b.y - a.y) * middle + ((b.x - a.x) / length) * offset * side
      }
      return { l, a, b, rect: l.w > 0 ? rectAt(label, l.w, l.h, 2) : undefined }
    })

  let unreadable = 0
  let crossings = 0
  nodeRects.forEach((n, i) => {
    for (let k = i + 1; k < nodeRects.length; k++)
      if (overlaps(n.rect, nodeRects[k].rect)) unreadable += 3
  })
  drawn.forEach((d, i) => {
    for (const n of nodeRects) {
      if (d.rect && overlaps(d.rect, n.rect)) unreadable++
      if (n.id !== d.l.source && n.id !== d.l.target && clip(d.a, d.b, n.rect)) unreadable++
    }
    for (let k = i + 1; k < drawn.length; k++) {
      const other = drawn[k]
      if (d.rect && other.rect && overlaps(d.rect, other.rect)) unreadable++
      if (linesCross(d.a, d.b, other.a, other.b)) crossings++
    }
  })
  return { unreadable, crossings }
}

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
