/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import type { RunModel, RunState } from '@nodebook/core'
import { buildRunModel, canRun } from '@nodebook/core'
import cytoscape from 'cytoscape'
import type { Core, ElementDefinition } from 'cytoscape'
import { isTransitionRole } from '@nodebook/dom'
import {
  amountText,
  arcText,
  barData,
  bendInferred,
  connectFrames,
  fitFrames,
  FONT,
  frameData,
  framesOf,
  isArc,
  keepInferredBent,
  layoutGraph,
  layoutProcess,
  LINE_HEIGHT,
  LINK_FONT,
  measure,
  NODE_FONT,
  PARALLEL_STEP,
  placeData,
  processStyles,
  resetFrames,
  wrap
} from '@nodebook/react/layout'
import type { Box, Point } from '@nodebook/react/layout'
import { download } from './page'
import { INPUT, readable, valueText } from './view'
import type { View } from './view'

/** Only these can be chosen and linked. Frames and moving dots are decoration. */
export const THINGS = 'node[kind != "frame"][kind != "token"]'

function elementsOf(full: View, showConclusions: boolean, isTall: boolean): ElementDefinition[] {
  const frames = framesOf(full.nodes, full.edges)
  const places = new Set(frames.flatMap((f) => f.members))
  // In a process map, lines from everything to its type would hide the process
  const view =
    frames.length > 0 ? { ...full, nodes: full.nodes.filter((n) => !full.types.has(n.id)) } : full
  const model = frames.length > 0 ? buildRunModel(view) : null
  // Written as an amount below the name
  const given = model?.kind === 'money' ? 'balance' : model?.kind === 'numbers' ? 'value' : ''
  const nodes = view.nodes.map((n) => {
    const own = view.attributes.filter(
      (a) =>
        a.source_id === n.id &&
        !(model?.places.has(n.id) && !a.negated && a.name.toLowerCase() === given)
    )
    const facts = own.map((a) =>
      // In a formula * means multiplication
      n.role === 'Function' && a.name.toLowerCase() === 'definition'
        ? wrap(`f(x) = ${a.value}`)
        : wrap(`${a.negated ? 'not ' : ''}${a.name}: ${valueText(a).replace(/[*]|\+\+/g, '')}`, 34)
    )
    // Shows that there is more to see, and which state is drawn
    if (n.morphs.length > 1)
      facts.unshift(
        wrap(`◐ ${view.states[n.id] ?? 'usual state'} (1 of ${n.morphs.length} states)`, 34)
      )
    const label = [
      wrap((n.quantifier ? `${n.quantifier} ` : '') + n.name),
      ...(facts.length > 0 ? ['—'.repeat(4), ...facts] : [])
    ].join('\n')
    const id = 'n:' + n.id
    if (isTransitionRole(n.role)) {
      const rest = label.split('\n').slice(wrap(n.name).split('\n').length)
      return {
        group: 'nodes' as const,
        data: {
          id,
          isFunction: n.role === 'Function',
          ...barData([wrap(n.name, 16), ...rest].join('\n'), isTall)
        }
      }
    }
    if (places.has(n.id)) {
      const isKnown = model?.places.has(n.id)
      const shown = isKnown ? amountText(model!, model!.start, n.id, view.currency) : ''
      const amount = isKnown ? model!.start.amounts.get(n.id) : undefined
      return { group: 'nodes' as const, data: { id, ...placeData(label, shown, amount) } }
    }
    const size = measure(label, NODE_FONT)
    const kind = n.role === 'class' ? 'class' : 'individual'
    const grow = kind === 'individual' ? { w: 1.15, h: 1.25 } : { w: 1, h: 1 }
    const w = (size.w + 32) * grow.w
    const h = (size.h + 20) * grow.h
    return { group: 'nodes' as const, data: { id, label, kind, w, h, boxW: w, boxH: h } }
  })
  const boxOf = new Map<string, Box>(
    nodes.map((n) => [n.data.id, { id: n.data.id, w: n.data.boxW, h: n.data.boxH }])
  )
  const frameNodes = frames.map((f) => {
    const members = f.members.map((m) => 'n:' + m)
    const boxes = members.map((m) => boxOf.get(m)!)
    return { group: 'nodes' as const, data: frameData({ ...f, members }, boxes, isTall) }
  })
  const link = (e: View['edges'][number], inferred: boolean): ElementDefinition => {
    // Colour and direction already tell what goes in and what comes out
    const isPlainArc = isArc(e) && !e.negated && places.has(e.target_id)
    const times = arcText(e.weight, isArc(e) && model?.kind === 'money' ? view.currency : undefined)
    const label = isPlainArc
      ? times
      : wrap(`${e.negated ? 'not ' : ''}${readable(e.name)} ${times}`.trim())
    const { w, h } = measure(label, LINK_FONT)
    return {
      group: 'edges',
      data: {
        id: (inferred ? 'i:' : 'e:') + e.id,
        // An arrow into the process for what goes in
        source: 'n:' + (e.name === INPUT ? e.target_id : e.source_id),
        target: 'n:' + (e.name === INPUT ? e.source_id : e.target_id),
        label,
        w: label ? w + 8 : 0,
        h: label ? h + 4 : 0,
        isArc: isArc(e),
        flow: isPlainArc ? (e.name === INPUT ? 'in' : 'out') : undefined,
        kind: inferred ? 'inferred' : e.negated ? 'negated' : 'stated'
      }
    }
  }
  const ids = new Set(view.nodes.map((n) => n.id))
  const known = (e: View['edges'][number]) => ids.has(e.source_id) && ids.has(e.target_id)
  return [
    ...frameNodes,
    ...nodes,
    ...view.edges.filter(known).map((e) => link(e, false)),
    ...(showConclusions ? view.inferred.filter(known).map((e) => link(e, true)) : [])
  ]
}

export function createGraph(container: HTMLElement): Core {
  const cy = cytoscape({
    container,
    minZoom: 0.1,
    maxZoom: 2.5,
    boxSelectionEnabled: false,
    selectionType: 'single',
    style: [
      {
        selector: 'node',
        style: {
          shape: 'round-rectangle',
          width: 'data(w)',
          height: 'data(h)',
          label: 'data(label)',
          'text-wrap': 'wrap',
          'text-valign': 'center',
          'text-halign': 'center',
          'font-family': FONT,
          'font-size': NODE_FONT,
          'line-height': LINE_HEIGHT - 0.15,
          color: '#16302b',
          'background-color': '#e3f1ec',
          'border-color': '#2f7d6b',
          'border-width': 1.5
        }
      },
      {
        selector: 'node[kind = "individual"]',
        style: {
          'background-color': '#fff6dd',
          'border-color': '#b98a1b',
          shape: 'ellipse'
        }
      },
      {
        selector: 'edge',
        style: {
          'curve-style': 'bezier',
          'control-point-step-size': PARALLEL_STEP,
          width: 1.8,
          'line-color': '#71827d',
          'target-arrow-color': '#71827d',
          'target-arrow-shape': 'triangle',
          label: 'data(label)',
          'text-wrap': 'wrap',
          'font-family': FONT,
          'font-size': LINK_FONT,
          color: '#26332f',
          'text-background-color': '#fbfcfb',
          'text-background-opacity': 1,
          'text-background-padding': '3px'
        }
      },
      ...processStyles(false),
      {
        selector: 'edge[kind = "negated"]',
        style: {
          'line-color': '#b3402f',
          'target-arrow-color': '#b3402f',
          color: '#b3402f',
          'target-arrow-shape': 'tee'
        }
      },
      {
        selector: 'edge[kind = "inferred"]',
        style: {
          'curve-style': 'unbundled-bezier',
          'control-point-distances': [60],
          'control-point-weights': [0.5],
          'line-style': 'dashed',
          'line-color': '#8a78c9',
          'target-arrow-color': '#8a78c9',
          color: '#5b46a8'
        }
      },
      {
        selector: '.chosen',
        style: {
          'border-width': 3.5,
          'border-color': '#d1495b',
          'line-color': '#d1495b',
          'target-arrow-color': '#d1495b',
          width: 3
        }
      },
      { selector: 'node.chosen', style: { width: 'data(w)', height: 'data(h)' } },
      {
        selector: 'node.goal',
        style: { 'border-width': 4, 'border-color': '#d1495b', 'border-style': 'dashed' }
      }
    ]
  })
  connectFrames(cy)
  keepInferredBent(cy)
  return cy
}

const layoutRuns = new WeakMap<Core, number>()

/** Shows the view. If the graph has changed then all nodes glide to their new places. */
export async function showView(
  cy: Core,
  view: View,
  options: { conclusions: boolean; birthplace?: Point; force?: boolean }
): Promise<void> {
  const screen = { width: Math.max(1, cy.width() - 96), height: Math.max(1, cy.height() - 176) }
  const elements = elementsOf(view, options.conclusions, screen.width < screen.height)
  const shape = () =>
    JSON.stringify(
      cy
        .elements('[kind != "inferred"][kind != "frame"]')
        .map((e) => [e.id(), e.data('w'), e.data('h'), e.data('kind')])
        .sort()
    )
  const before = shape()
  const wasEmpty = cy.nodes().empty()
  const wanted = new Map(elements.map((e) => [e.data.id!, e]))
  cy.batch(() => {
    cy.elements().forEach((e) => {
      if (!wanted.has(e.id())) e.remove()
    })
    for (const element of elements) {
      const existing = cy.getElementById(element.data.id!)
      if (existing.nonempty()) {
        existing.data(element.data)
        continue
      }
      if (element.group === 'nodes') {
        // A new node starts where it was made, or next to the node it is linked to
        const link = elements.find(
          (e) => e.data.target === element.data.id || e.data.source === element.data.id
        )
        const friend =
          link &&
          cy.getElementById(
            link.data.source === element.data.id ? link.data.target! : link.data.source!
          )
        const extent = cy.extent()
        element.position =
          options.birthplace ??
          (friend?.nonempty()
            ? { ...(friend as cytoscape.NodeSingular).position() }
            : { x: (extent.x1 + extent.x2) / 2, y: (extent.y1 + extent.y2) / 2 })
      }
      cy.add(element)
    }
  })
  if (before === shape() && !options.force) {
    bendInferred(cy)
    return fitFrames(cy)
  }
  resetFrames(cy)

  const run = (layoutRuns.get(cy) ?? 0) + 1
  layoutRuns.set(cy, run)
  const ofKind = (isFrame: boolean) =>
    elements.filter((e) => e.group === 'nodes' && (e.data.kind === 'frame') === isFrame)
  const boxes = ofKind(false).map((e) => ({
    id: e.data.id!,
    w: e.data.boxW as number,
    h: e.data.boxH as number,
    dx: e.data.dx as number | undefined,
    dy: e.data.dy as number | undefined
  }))
  const links = elements
    .filter((e) => e.group === 'edges' && e.data.kind !== 'inferred')
    .map((e) => ({
      id: e.data.id!,
      w: e.data.w as number,
      h: e.data.h as number,
      source: e.data.source!,
      target: e.data.target!
    }))
  const frames = ofKind(true).map((e) => ({
    id: e.data.id!,
    members: e.data.members as string[]
  }))
  const positions =
    frames.length > 0
      ? await layoutProcess(boxes, links, frames, screen)
      : await layoutGraph(boxes, links, screen)
  if (layoutRuns.get(cy) !== run || cy.destroyed()) return

  const still = wasEmpty || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  cy.stop()
  cy.nodes().stop()
  const goal = viewportFor(cy, positions)
  bendInferred(cy, positions)
  if (still) {
    cy.nodes().positions((n) => positions.get(n.id())!)
    if (goal) cy.viewport(goal)
    return
  }
  cy.nodes().forEach((n) => {
    n.animate({ position: positions.get(n.id())! }, { duration: 700, easing: 'ease-in-out-cubic' })
  })
  if (goal) cy.animate({ ...goal }, { duration: 700, easing: 'ease-in-out-cubic' })
}

function viewportFor(
  cy: Core,
  positions: Map<string, Point>
): { zoom: number; pan: Point } | undefined {
  if (positions.size === 0 || cy.width() === 0) return undefined
  const rects = cy.nodes('[kind != "token"]').map((n) => {
    const at = positions.get(n.id())!
    const p = { x: at.x + (n.data('dx') ?? 0), y: at.y + (n.data('dy') ?? 0) }
    const [w, h] = [n.data('boxW') / 2, n.data('boxH') / 2]
    return [p.x - w, p.y - h, p.x + w, p.y + h]
  })
  const [x1, y1] = [0, 1].map((i) => Math.min(...rects.map((r) => r[i])))
  const [x2, y2] = [2, 3].map((i) => Math.max(...rects.map((r) => r[i])))
  const margin = 48
  // The card of the chosen node covers the bottom
  const height = Math.max(120, cy.height() - 2 * margin - 80)
  const zoom = Math.max(
    0.1,
    Math.min(1.15, (cy.width() - 2 * margin) / (x2 - x1), height / (y2 - y1))
  )
  return {
    zoom,
    pan: {
      x: cy.width() / 2 - (zoom * (x1 + x2)) / 2,
      y: margin + height / 2 - (zoom * (y1 + y2)) / 2
    }
  }
}

/** Moves the drawing up if something at the bottom covers the node */
export function uncover(cy: Core, id: string, coveredHeight: number): void {
  const node = cy.getElementById(id)
  if (node.empty()) return
  const bottom = node.renderedPosition().y + node.renderedHeight() / 2 + 16
  const limit = cy.height() - coveredHeight
  if (bottom > limit) cy.animate({ panBy: { x: 0, y: limit - bottom } }, { duration: 250 })
}

/**
 * Shows how much there is of everything, and which processes can run.
 *
 * @return takes it away again
 */
export function showAmounts(
  cy: Core,
  model: RunModel,
  state: RunState,
  currency: string
): () => void {
  const before = new Map<string, { label: string; w: number; h: number; amount: number }>()
  cy.batch(() => {
    for (const id of model.places) {
      const amount = state.amounts.get(id) ?? 0
      const node = cy.getElementById('n:' + id)
      if (node.empty()) continue
      const { label, plain, w, h, amount: old } = node.data()
      before.set(node.id(), { label, w, h, amount: old })
      const next = `${plain}\n${amountText(model, state, id, currency)}`
      node.data({ label: next, w: Math.max(w, measure(next, NODE_FONT).w + 24), amount })
    }
    for (const id of model.processes.filter((p) => canRun(model, state, p)))
      cy.getElementById('n:' + id).addClass('ready')
  })
  return () => {
    if (cy.destroyed()) return
    cy.batch(() => {
      for (const [id, data] of before) cy.getElementById(id).data(data)
      cy.nodes().removeClass('ready')
    })
  }
}

/** Makes the drawing fit above something that covers the bottom */
export function fitAbove(cy: Core, coveredHeight: number): void {
  if (cy.nodes().empty()) return
  // Not boundingBox(), which makes cytoscape draw changed labels at their old size
  const edgesOf = (axis: 'x' | 'y', size: string, shift: string) => {
    const ends = cy.nodes('[kind != "token"]').map((n) => {
      const middle = n.position(axis) + (n.data(shift) ?? 0)
      return [middle - n.data(size) / 2, middle + n.data(size) / 2]
    })
    return [Math.min(...ends.map((e) => e[0])), Math.max(...ends.map((e) => e[1]))]
  }
  const [x1, x2] = edgesOf('x', 'boxW', 'dx')
  const [y1, y2] = edgesOf('y', 'boxH', 'dy')
  const margin = 24
  const height = Math.max(80, cy.height() - coveredHeight - 2 * margin)
  const zoom = Math.min(1.15, (cy.width() - 2 * margin) / (x2 - x1), height / (y2 - y1))
  const pan = {
    x: cy.width() / 2 - (zoom * (x1 + x2)) / 2,
    y: margin + height / 2 - (zoom * (y1 + y2)) / 2
  }
  cy.animate({ zoom, pan }, { duration: 300 })
}

export async function savePicture(cy: Core, format: 'png' | 'jpg' | 'svg'): Promise<void> {
  const chosen = cy.elements('.chosen')
  chosen.removeClass('chosen')
  const look = { full: true, scale: format === 'svg' ? 1 : 3, bg: '#ffffff' }
  let blob: Blob
  if (format === 'svg') {
    const { default: plugin } = await import('cytoscape-svg')
    if (!('svg' in cy)) cytoscape.use(plugin)
    blob = new Blob([(cy as unknown as { svg: (o: object) => string }).svg(look)], {
      type: 'image/svg+xml'
    })
  } else {
    blob =
      format === 'png'
        ? cy.png({ ...look, output: 'blob' })
        : cy.jpg({ ...look, quality: 0.92, output: 'blob' })
  }
  chosen.addClass('chosen')
  download(`nodebook.${format}`, blob)
}
