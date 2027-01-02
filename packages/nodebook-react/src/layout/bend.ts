/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { Core, EdgeSingular, NodeCollection } from 'cytoscape'
import { clip, drawLinks, offsetsOf, overlaps, rectAt, rectsOf } from './geometry'
import type { Box, Link, Point, Positions, Rect } from './geometry'
import { LINK_FONT, measure } from './process-map'

/** How far a dashed arrow bends, from the best to the worst. The curve itself goes half as far. */
const BENDS = [40, 70, 100, 130, 170, 210, 260, 320].flatMap((bend) => [bend, -bend])

/**
 * Chooses how far each conclusion bends, so that its label covers no node and no other label.
 * Conclusions are added to a finished drawing, and the nodes stay where they are.
 */
export function bendConclusions(
  nodes: Box[],
  links: Link[],
  conclusions: Link[],
  positions: Positions
): Map<string, number> {
  const nodeRects = rectsOf(nodes, positions)
  const rects = new Map(nodeRects.map((n) => [n.id, n.rect]))
  const labels = drawLinks(nodeRects, links, offsetsOf(links), positions).flatMap(
    (d) => d.rect ?? []
  )
  const lengthOf = (l: Link) => {
    const [a, b] = [positions.get(l.source)!, positions.get(l.target)!]
    return Math.hypot(b.x - a.x, b.y - a.y)
  }
  const bends = new Map<string, number>()
  // Short arrows have the least room
  for (const l of [...conclusions].sort((a, b) => lengthOf(a) - lengthOf(b))) {
    const length = lengthOf(l)
    if (length === 0) continue
    const a = positions.get(l.source)!
    const b = positions.get(l.target)!
    const from = clip(a, b, rects.get(l.source)!)?.[1] ?? 0
    const to = clip(a, b, rects.get(l.target)!)?.[0] ?? 1
    const pointAt = (t: number, bend: number): Point => {
      const along = from + (to - from) * t
      const aside = (2 * t * (1 - t) * bend) / length
      return {
        x: a.x + (b.x - a.x) * along - (b.y - a.y) * aside,
        y: a.y + (b.y - a.y) * along + (b.x - a.x) * aside
      }
    }
    let best: { bend: number; cost: number; label?: Rect } = { bend: BENDS[0], cost: Infinity }
    for (const bend of BENDS) {
      const label = rectAt(pointAt(0.5, bend), l.w, l.h, 2)
      const curve = [0.15, 0.3, 0.4, 0.5, 0.6, 0.7, 0.85].map((t) =>
        rectAt(pointAt(t, bend), 0, 0, 1)
      )
      let cost = Math.abs(bend) / 100
      for (const n of nodeRects) {
        if (overlaps(label, n.rect)) cost += 10
        if (n.id === l.source || n.id === l.target) continue
        if (curve.some((p) => overlaps(p, n.rect))) cost += 5
      }
      for (const other of labels) if (overlaps(label, other)) cost += 10
      if (cost < best.cost) best = { bend, cost, label }
    }
    bends.set(l.id, best.bend)
    if (best.label) labels.push(best.label)
  }
  return bends
}

/**
 * Bends the dashed arrows around everything else in the drawing.
 *
 * @param goal where the nodes are going to be, if they are still moving
 */
export function bendInferred(cy: Core, goal?: Positions): void {
  const conclusions = cy.edges('[edgeType = "inferred"], [kind = "inferred"]')
  if (conclusions.empty()) return
  const nodes = cy
    .nodes('[kind != "frame"][kind != "token"]')
    .filter((n) => n.data('boxW') !== undefined) as NodeCollection
  const boxes = nodes.map((n) => ({
    id: n.id(),
    w: n.data('boxW') as number,
    h: n.data('boxH') as number,
    dx: n.data('dx') as number | undefined,
    dy: n.data('dy') as number | undefined
  }))
  const positions: Positions = new Map(
    nodes.map((n) => [n.id(), goal?.get(n.id()) ?? { ...n.position() }])
  )
  const linkOf = (e: EdgeSingular): Link => {
    const size = e.data('label') ? measure(e.data('label') as string, LINK_FONT) : { w: -8, h: -4 }
    return {
      id: e.id(),
      source: e.source().id(),
      target: e.target().id(),
      w: size.w + 8,
      h: size.h + 4
    }
  }
  const isPlaced = (l: Link) => positions.has(l.source) && positions.has(l.target)
  const bends = bendConclusions(
    boxes,
    cy.edges().not(conclusions).map(linkOf).filter(isPlaced),
    conclusions.map(linkOf).filter(isPlaced),
    positions
  )
  cy.batch(() => {
    for (const [id, bend] of bends)
      cy.getElementById(id).style('control-point-distances', [bend] as unknown as number)
  })
}

/** Bends them again after somebody has moved a node */
export function keepInferredBent(cy: Core): void {
  cy.on('dragfree', 'node', () => bendInferred(cy))
}
