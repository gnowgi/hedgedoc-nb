/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { layoutGraph } from './layout'
import type { Box, Link, Positions } from './layout'
import { layoutProcess } from './process-layout'
import type { Group } from './process-layout'

const MOST_REMEMBERED = 50
const known = new Map<string, Promise<Positions>>()

/**
 * Finds places for everything. The same graph gets its places at once the next time, because a page can show a graph
 * again and again while it is edited.
 */
export function placeBoxes(
  boxes: Box[],
  links: Link[],
  groups: Group[],
  screen: { width: number; height: number }
): Promise<Positions> {
  const key = JSON.stringify([boxes, links, groups, screen])
  const before = known.get(key)
  if (before) return before
  const places =
    groups.length > 0
      ? layoutProcess(boxes, links, groups, screen)
      : layoutGraph(boxes, links, screen)
  known.set(key, places)
  places.catch(() => known.delete(key))
  if (known.size > MOST_REMEMBERED) known.delete(known.keys().next().value!)
  return places
}
