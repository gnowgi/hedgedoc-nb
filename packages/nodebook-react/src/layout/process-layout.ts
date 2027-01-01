/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { compact, compactCost, MOST_BOXES, prepareJudge, READABLE_ZOOM } from './compact'
import { arrange, draftLayered, improve, sizeOf } from './layout'
import type { Box, Link, Point, Positions } from './layout'
import { packGroup } from './process-map'

/** Things that are drawn together in a frame: what goes into one process, or what comes out of it */
export interface Group {
  id: string
  members: string[]
}

/**
 * Places a process map: every frame stays together, and everything flows from left to right, or from top to bottom on
 * tall screens. A map that would become too small in this way, such as a long cycle, is bent to fill the screen.
 *
 * @return the places of the nodes and of the frames
 */
export async function layoutProcess(
  nodes: Box[],
  links: Link[],
  groups: Group[],
  screen: { width: number; height: number }
): Promise<Positions> {
  if (nodes.length === 0) return new Map()
  const aspect = screen.width / screen.height
  const isTall = aspect < 1
  const boxes = new Map(nodes.map((n) => [n.id, n]))
  const groupOf = new Map(groups.flatMap((g) => g.members.map((m) => [m, g.id])))
  const pack = (g: Group) =>
    packGroup(
      g.members.map((m) => boxes.get(m)!),
      isTall
    )
  const packs = new Map<string, ReturnType<typeof packGroup>>(groups.map((g) => [g.id, pack(g)]))
  for (const n of nodes) {
    if (!groupOf.has(n.id))
      packs.set('1:' + n.id, {
        w: n.w,
        h: n.h,
        offsets: new Map([[n.id, { x: -(n.dx ?? 0), y: -(n.dy ?? 0) }]])
      })
  }
  const unitOf = (id: string) => groupOf.get(id) ?? '1:' + id
  const units: Box[] = [...packs].map(([id, { w, h }]) => ({ id, w, h }))
  const unitLinks = new Map<string, Link>()
  for (const l of links) {
    const [source, target] = [unitOf(l.source), unitOf(l.target)]
    const id = `${source}\n${target}`
    const known = unitLinks.get(id)
    if (source !== target)
      unitLinks.set(id, {
        id,
        source,
        target,
        w: Math.max(l.w, known?.w ?? 0),
        h: Math.max(l.h, known?.h ?? 0)
      })
  }
  const between = [...unitLinks.values()]

  const expand = (places: Positions): Positions => {
    const all = new Map(places)
    for (const [id, { offsets }] of packs) {
      const middle = places.get(id)!
      for (const [member, o] of offsets) all.set(member, { x: middle.x + o.x, y: middle.y + o.y })
    }
    return all
  }
  const judge = prepareJudge(units, packs, nodes, links, unitOf, isTall)
  const problemsOf = (places: Positions): number => judge(places).problems

  const effort = nodes.length + links.length
  const flow = isTall ? 'DOWN' : 'RIGHT'
  const straight = arrange(
    units,
    [await draftLayered(units, between, flow)],
    problemsOf,
    aspect,
    effort
  )
  const isSmall = screen.width / sizeOf(units, straight, aspect) < READABLE_ZOOM
  let places = straight
  let costOf = problemsOf
  if (isSmall && units.length <= MOST_BOXES) {
    // In large maps it matters more that everything is close together than that it flows in one direction
    costOf = compactCost(units, judge, screen)
    const start = await draftLayered(units, between, 'DOWN')
    places = await compact(units, between, [straight], [straight, start], costOf, effort)
  } else straighten()

  /** Moves the processes next to the things they are linked to, so that links aren't slightly crooked */
  function straighten(): void {
    const axis = isTall ? 'x' : 'y'
    for (const n of nodes) {
      if (groupOf.has(n.id)) continue
      const all = expand(places)
      const ends = links
        .filter((l) => l.source === n.id || l.target === n.id)
        .map((l) => all.get(l.source === n.id ? l.target : l.source)![axis])
      if (ends.length === 0) continue
      const wanted = ends.reduce((a, b) => a + b) / ends.length
      const id = unitOf(n.id)
      const old = places.get(id)!
      const moved = new Map(places).set(id, {
        ...old,
        [axis]: old[axis] + wanted - all.get(n.id)![axis]
      })
      if (problemsOf(moved) <= problemsOf(places)) places = moved
    }
  }

  // Puts the members of each frame into the order in which their links cross least
  let cost = costOf(places)
  for (const g of groups) {
    if (g.members.length < 2) continue
    const all = expand(places)
    const before = packs.get(g.id)!
    const pullOf = (member: string): number => {
      const others = links
        .filter((l) => l.source === member || l.target === member)
        .map((l) => all.get(l.source === member ? l.target : l.source)!)
      const own = all.get(g.id)!
      const sum = others.reduce(
        (s: number, p: Point) => s + (isTall ? p.x - own.x : p.y - own.y),
        0
      )
      return others.length > 0 ? sum / others.length : 0
    }
    const pulls = new Map(g.members.map((m) => [m, pullOf(m)]))
    packs.set(
      g.id,
      pack({ id: g.id, members: [...g.members].sort((a, b) => pulls.get(a)! - pulls.get(b)!) })
    )
    const now = costOf(places)
    if (now < cost) cost = now
    else packs.set(g.id, before)
  }
  // The members have moved, so small corrections may be possible
  if (costOf !== problemsOf)
    places = improve(units, places, costOf, Math.floor(6e6 / effort ** 2), {
      rounds: 3,
      steps: [12, 40, 110]
    })
  return expand(places)
}
