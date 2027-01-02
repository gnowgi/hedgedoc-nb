/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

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

export interface Rect {
  x1: number
  y1: number
  x2: number
  y2: number
}
export const rectAt = (c: Point, w: number, h: number, pad: number): Rect => ({
  x1: c.x - w / 2 - pad,
  y1: c.y - h / 2 - pad,
  x2: c.x + w / 2 + pad,
  y2: c.y + h / 2 + pad
})
const middleOf = (b: Box, positions: Positions): Point => {
  const p = positions.get(b.id)!
  return { x: p.x + (b.dx ?? 0), y: p.y + (b.dy ?? 0) }
}
export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2

/** The part of the line from a to b that is inside the rectangle, as fractions of the line. */
export function clip(a: Point, b: Point, r: Rect): [number, number] | undefined {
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
  return check(nodes, links, offsetsOf(links), positions)
}

/** How far each link is from the straight line, because of other links between the same nodes */
export function offsetsOf(links: Link[]): Map<string, number> {
  const siblings = new Map<string, string[]>()
  const pairOf = (l: Link) => [l.source, l.target].sort().join('\n')
  for (const l of links) siblings.set(pairOf(l), [...(siblings.get(pairOf(l)) ?? []), l.id])
  return new Map(
    links.map((l) => {
      const all = siblings.get(pairOf(l))!
      return [l.id, ((all.indexOf(l.id) - (all.length - 1) / 2) * PARALLEL_STEP) / 2]
    })
  )
}

export type NodeRects = { id: string; rect: Rect }[]
export const rectsOf = (nodes: Box[], positions: Positions): NodeRects =>
  nodes.map((n) => ({
    id: n.id,
    rect: rectAt(middleOf(n, positions), n.w, n.h, GAP / 2)
  }))

/** The links between different nodes, and where their labels are */
export function drawLinks(
  nodeRects: NodeRects,
  links: Link[],
  offsets: Map<string, number>,
  positions: Positions
): { l: Link; a: Point; b: Point; rect?: Rect }[] {
  const rects = new Map(nodeRects.map((n) => [n.id, n.rect]))
  return links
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
}

function check(
  nodes: Box[],
  links: Link[],
  offsets: Map<string, number>,
  positions: Positions
): Problems {
  const nodeRects = rectsOf(nodes, positions)
  const drawn = drawLinks(nodeRects, links, offsets, positions)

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
