/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { improve, PARALLEL_STEP, relax, sizeOf, turn } from './layout'
import type { Box, Link, Positions } from './layout'

/** Below this zoom names are hard to read */
export const READABLE_ZOOM = 0.75
/** Larger graphs would take too long */
export const MOST_BOXES = 120

/** Tells how many problems a drawing has, and how long its links are together */
export type Judge = (places: Positions) => { problems: number; length: number }

/** In large graphs it also counts how much they have to be shrunk, and how far the eye has to follow the links */
export const compactCost =
  (units: Box[], judge: Judge, screen: { width: number; height: number }) =>
  (places: Positions): number => {
    const { problems, length } = judge(places)
    const size = sizeOf(units, places, screen.width / screen.height)
    // No need to come closer when everything can be read
    return problems + Math.max(size, screen.width / READABLE_ZOOM) / 20 + length / 200
  }

/**
 * Brings the boxes of a large graph close together, so that it can be read without zooming in.
 *
 * @param drafts drawings to start from
 * @param seeds drawings to relax first
 * @param effort how long it takes to find the cost of a drawing: the number of nodes and links
 */
export async function compact(
  units: Box[],
  links: Link[],
  drafts: Positions[],
  seeds: Positions[],
  costOf: (places: Positions) => number,
  effort: number
): Promise<Positions> {
  const relaxed = seeds.map((seed) =>
    relax(
      units,
      links,
      seed,
      (a, b, l) => (Math.hypot(a.w, a.h) + Math.hypot(b.w, b.h)) * 0.4 + l.w * 0.8 + 30
    )
  )
  const refine = async (draft: Positions, rounds: number) => {
    // Lets the browser react in between
    await new Promise((resolve) => setTimeout(resolve))
    const at = improve(units, draft, costOf, Math.floor(1.2e7 / effort ** 2), {
      rounds,
      steps: [12, 40, 110, 260],
      swaps: true
    })
    return { at, cost: costOf(at) }
  }
  const promising = [...drafts, ...relaxed, ...relaxed.map(turn)]
    .map((at) => ({ at, cost: costOf(at) }))
    .sort((a, b) => a.cost - b.cost)
    .slice(0, 3)
  const refined: { at: Positions; cost: number }[] = []
  for (const { at } of promising) refined.push(await refine(at, 1))
  refined.sort((a, b) => a.cost - b.cost)
  return (await refine(refined[0].at, 10)).at
}

/**
 * Prepares a fast check, because a layout compares thousands of drawings.
 *
 * @return how many problems a drawing has, and how long its links are together
 */
export function prepareJudge(
  units: Box[],
  packs: Map<string, { offsets: Positions }>,
  nodes: Box[],
  links: Link[],
  unitOf: (id: string) => string,
  isTall: boolean
): Judge {
  const unitIndex = new Map(units.map((u, i) => [u.id, i]))
  const nodeIndex = new Map(nodes.map((n, i) => [n.id, i]))
  const home = nodes.map((n) => unitIndex.get(unitOf(n.id))!)
  const ends = links
    .map((l) => ({ a: nodeIndex.get(l.source)!, b: nodeIndex.get(l.target)!, w: l.w, h: l.h }))
    .filter((l) => l.a !== l.b)
  // Links between the same two nodes are drawn as curves next to each other
  const pairOf = (l: { a: number; b: number }) =>
    Math.min(l.a, l.b) * nodes.length + Math.max(l.a, l.b)
  const siblings = new Map<number, number[]>()
  ends.forEach((l, i) => siblings.set(pairOf(l), [...(siblings.get(pairOf(l)) ?? []), i]))
  const bends = ends.map((l, i) => {
    const all = siblings.get(pairOf(l))!
    const bend = ((all.indexOf(i) - (all.length - 1) / 2) * PARALLEL_STEP) / 2
    return nodes[l.a].id < nodes[l.b].id ? bend : -bend
  })
  const nodeCount = nodes.length
  const unitCount = units.length
  const linkCount = ends.length
  const numbers = (list: number[]) => Float64Array.from(list)
  // Plain lists of numbers, because this runs thousands of times
  const from = Int32Array.from(ends.map((l) => l.a))
  const to = Int32Array.from(ends.map((l) => l.b))
  const labelW = numbers(ends.map((l) => l.w))
  const labelH = numbers(ends.map((l) => l.h))
  const nodeW = numbers(nodes.map((n) => n.w / 2))
  const nodeH = numbers(nodes.map((n) => n.h / 2))
  const unitW = numbers(units.map((u) => u.w / 2))
  const unitH = numbers(units.map((u) => u.h / 2))
  const homes = Int32Array.from(home)
  const hasName = nodes.map((n) => Boolean(n.dx || n.dy))
  const lx = new Float64Array(linkCount)
  const ly = new Float64Array(linkCount)
  const x = new Float64Array(nodeCount)
  const y = new Float64Array(nodeCount)
  const ux = new Float64Array(unitCount)
  const uy = new Float64Array(unitCount)
  const GAP = 10

  /** Whether a line, seen from the middle of a box, touches it. The box is given by half its size. */
  const touches = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    w: number,
    h: number
  ): boolean => {
    if ((x1 < -w && x2 < -w) || (x1 > w && x2 > w)) return false
    if ((y1 < -h && y2 < -h) || (y1 > h && y2 > h)) return false
    const dx = x2 - x1
    const dy = y2 - y1
    return Math.abs(x1 * dy - y1 * dx) <= w * Math.abs(dy) + h * Math.abs(dx)
  }
  /** Whether a link leaves a process on the side where its name is */
  const runsThroughName = (own: number, other: number): boolean => {
    if (!hasName[own]) return false
    const { w, h } = nodes[own]
    const dx = x[other] - x[own]
    const dy = y[other] - y[own]
    return isTall
      ? dx > w / 3 && Math.abs(dy) < dx * 0.3
      : dy > h / 2 && Math.abs(dx) < (dy * w) / h
  }

  return (places) => {
    for (let i = 0; i < unitCount; i++) {
      const p = places.get(units[i].id)!
      ux[i] = p.x
      uy[i] = p.y
      // Read again each time, because the order in the frames can change
      packs.get(units[i].id)!.offsets.forEach((o, id) => {
        const n = nodeIndex.get(id)!
        x[n] = p.x + o.x
        y[n] = p.y + o.y
      })
    }
    let problems = 0
    let length = 0
    for (let i = 0; i < unitCount; i++)
      for (let k = i + 1; k < unitCount; k++)
        if (
          Math.abs(ux[i] - ux[k]) < unitW[i] + unitW[k] + GAP &&
          Math.abs(uy[i] - uy[k]) < unitH[i] + unitH[k] + GAP
        )
          problems += 30
    for (let i = 0; i < linkCount; i++) {
      const a = from[i]
      const b = to[i]
      const dx = x[b] - x[a]
      const dy = y[b] - y[a]
      const wide = Math.abs(dx) || 1
      const high = Math.abs(dy) || 1
      const long = Math.sqrt(dx * dx + dy * dy) || 1
      length += long
      // The middle of the part that isn't hidden by the nodes
      const start = Math.min(0.5, nodeW[a] / wide, nodeH[a] / high)
      const end = 1 - Math.min(0.5, nodeW[b] / wide, nodeH[b] / high)
      const middle = (start + end) / 2
      // Some of the line and its arrow have to be visible on both sides of the label
      const covered = Math.min((labelW[i] * long) / wide, (labelH[i] * long) / high)
      if ((end - start) * long < covered + (labelW[i] > 0 ? 44 : 26)) problems += 8
      lx[i] = x[a] + dx * middle - (dy / long) * bends[i]
      ly[i] = y[a] + dy * middle + (dx / long) * bends[i]
    }
    for (let i = 0; i < linkCount; i++) {
      const a = from[i]
      const b = to[i]
      const ax = x[a]
      const ay = y[a]
      const bx = x[b]
      const by = y[b]
      const dx = bx - ax
      const dy = by - ay
      const w = labelW[i] / 2
      const h = labelH[i] / 2
      if (runsThroughName(a, b)) problems += 10
      if (runsThroughName(b, a)) problems += 10
      for (let u = 0; u < unitCount; u++) {
        const cx = ux[u]
        const cy = uy[u]
        if (
          homes[a] !== u &&
          homes[b] !== u &&
          touches(ax - cx, ay - cy, bx - cx, by - cy, unitW[u] + GAP / 2, unitH[u] + GAP / 2)
        )
          problems += 6
        if (
          w > 0 &&
          Math.abs(lx[i] - cx) < unitW[u] + w + 8 &&
          Math.abs(ly[i] - cy) < unitH[u] + h + 8
        )
          problems += 10
      }
      if (nodeCount > unitCount)
        for (let n = 0; n < nodeCount; n++) {
          if (n === a || n === b || (homes[n] !== homes[a] && homes[n] !== homes[b])) continue
          if (touches(ax - x[n], ay - y[n], bx - x[n], by - y[n], nodeW[n], nodeH[n]))
            problems += 10
        }
      for (let k = i + 1; k < linkCount; k++) {
        if (
          w > 0 &&
          labelW[k] > 0 &&
          Math.abs(lx[i] - lx[k]) < w + labelW[k] / 2 + 4 &&
          Math.abs(ly[i] - ly[k]) < h + labelH[k] / 2 + 4
        )
          problems += 10
        const cx = x[from[k]]
        const cy = y[from[k]]
        const ex = x[to[k]]
        const ey = y[to[k]]
        if (
          (dx * (cy - ay) - dy * (cx - ax)) * (dx * (ey - ay) - dy * (ex - ax)) < 0 &&
          ((ex - cx) * (ay - cy) - (ey - cy) * (ax - cx)) *
            ((ex - cx) * (by - cy) - (ey - cy) * (bx - cx)) <
            0
        )
          problems += 2
      }
    }
    return { problems, length }
  }
}
