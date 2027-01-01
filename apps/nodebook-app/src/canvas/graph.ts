/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import cytoscape from 'cytoscape'
import type { Core, ElementDefinition } from 'cytoscape'
import { layoutGraph, PARALLEL_STEP } from './layout'
import type { Point } from './layout'
import { download } from './page'
import { INPUT, OUTPUT, readable, valueText } from './view'
import type { View } from './view'

const FONT = '"Noto Sans", "Noto Sans Devanagari", system-ui, sans-serif'
const NODE_FONT = 16
const LINK_FONT = 14
const LINE_HEIGHT = 1.4

const pen = document.createElement('canvas').getContext('2d')!
function measure(label: string, size: number): { w: number; h: number } {
  pen.font = `${size}px ${FONT}`
  const lines = label.split('\n')
  return {
    w: Math.ceil(Math.max(...lines.map((l) => pen.measureText(l).width))),
    h: Math.ceil(lines.length * size * LINE_HEIGHT)
  }
}

function wrap(text: string, limit = 26): string {
  const lines = ['']
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1]
    if (last && last.length + word.length >= limit) lines.push(word)
    else lines[lines.length - 1] = last ? `${last} ${word}` : word
  }
  return lines.join('\n')
}

function elementsOf(view: View, showConclusions: boolean): ElementDefinition[] {
  const nodes = view.nodes.map((n) => {
    const own = view.attributes.filter((a) => a.source_id === n.id)
    const facts = own.map((a) =>
      wrap(`${a.negated ? 'not ' : ''}${a.name}: ${valueText(a).replace(/[*]|\+\+/g, '')}`, 34)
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
    const { w, h } = measure(label, NODE_FONT)
    const kind = n.role === 'class' ? 'class' : n.role === 'Transition' ? 'process' : 'individual'
    return { group: 'nodes' as const, data: { id: 'n:' + n.id, label, kind, w: w + 32, h: h + 20 } }
  })
  const link = (e: View['edges'][number], inferred: boolean): ElementDefinition => {
    const label = wrap(
      `${e.negated ? 'not ' : ''}${readable(e.name)}${e.weight === 1 ? '' : ` ×${e.weight}`}`
    )
    const { w, h } = measure(label, LINK_FONT)
    return {
      group: 'edges',
      data: {
        id: (inferred ? 'i:' : 'e:') + e.id,
        // An arrow into the process for what goes in
        source: 'n:' + (e.name === INPUT ? e.target_id : e.source_id),
        target: 'n:' + (e.name === INPUT ? e.source_id : e.target_id),
        label,
        w: w + 8,
        h: h + 4,
        isArc: e.name === INPUT || e.name === OUTPUT,
        kind: inferred ? 'inferred' : e.negated ? 'negated' : 'stated'
      }
    }
  }
  const ids = new Set(view.nodes.map((n) => n.id))
  const known = (e: View['edges'][number]) => ids.has(e.source_id) && ids.has(e.target_id)
  return [
    ...nodes,
    ...view.edges.filter(known).map((e) => link(e, false)),
    ...(showConclusions ? view.inferred.filter(known).map((e) => link(e, true)) : [])
  ]
}

export function createGraph(container: HTMLElement): Core {
  return cytoscape({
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
          shape: 'ellipse',
          width: (n: cytoscape.NodeSingular) => n.data('w') * 1.15,
          height: (n: cytoscape.NodeSingular) => n.data('h') * 1.25
        }
      },
      {
        selector: 'node[kind = "process"]',
        style: { 'background-color': '#ece8fa', 'border-color': '#6a55b8', shape: 'cut-rectangle' }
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
        selector: 'node.chosen[kind = "individual"]',
        style: {
          width: (n: cytoscape.NodeSingular) => n.data('w') * 1.15,
          height: (n: cytoscape.NodeSingular) => n.data('h') * 1.25
        }
      },
      {
        selector: 'node.goal',
        style: { 'border-width': 4, 'border-color': '#d1495b', 'border-style': 'dashed' }
      },
      {
        selector: 'node.ready',
        style: { 'background-color': '#6a55b8', color: '#ffffff', 'border-width': 3 }
      },
      { selector: 'node.used-up', style: { opacity: 0.55 } },
      {
        selector: 'node[kind = "token"]',
        style: {
          shape: 'ellipse',
          'background-color': '#d1495b',
          'border-width': 0,
          events: 'no',
          'z-index': 20
        }
      }
    ]
  })
}

const layoutRuns = new WeakMap<Core, number>()

/** Shows the view. If the graph has changed then all nodes glide to their new places. */
export async function showView(
  cy: Core,
  view: View,
  options: { conclusions: boolean; birthplace?: Point; force?: boolean }
): Promise<void> {
  const elements = elementsOf(view, options.conclusions)
  const shape = () =>
    JSON.stringify(
      cy
        .elements('[kind != "inferred"]')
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
  if (before === shape() && !options.force) return

  const run = (layoutRuns.get(cy) ?? 0) + 1
  layoutRuns.set(cy, run)
  const size = (e: ElementDefinition) => {
    const isOval = e.data.kind === 'individual'
    return {
      id: e.data.id!,
      w: (e.data.w as number) * (isOval ? 1.15 : 1),
      h: (e.data.h as number) * (isOval ? 1.25 : 1)
    }
  }
  const positions = await layoutGraph(
    elements.filter((e) => e.group === 'nodes').map(size),
    elements
      .filter((e) => e.group === 'edges' && e.data.kind !== 'inferred')
      .map((e) => ({
        id: e.data.id!,
        w: e.data.w as number,
        h: e.data.h as number,
        source: e.data.source!,
        target: e.data.target!
      })),
    {
      aspect: cy.width() / Math.max(1, cy.height() - 80),
      isProcess:
        elements.some((e) => e.data.kind === 'process') && elements.some((e) => e.data.isArc)
    }
  )
  if (layoutRuns.get(cy) !== run || cy.destroyed()) return

  const still = wasEmpty || window.matchMedia('(prefers-reduced-motion: reduce)').matches
  cy.stop()
  cy.nodes().stop()
  const goal = viewportFor(cy, positions)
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
  const rects = cy.nodes().map((n) => {
    const p = positions.get(n.id())!
    return [p.x - n.width() / 2, p.y - n.height() / 2, p.x + n.width() / 2, p.y + n.height() / 2]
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
export function showAmounts(cy: Core, amounts: Map<string, number>, ready: string[]): () => void {
  const plain = new Map<string, { label: string; w: number; h: number }>()
  cy.batch(() => {
    for (const [id, amount] of amounts) {
      const node = cy.getElementById('n:' + id)
      if (node.empty()) continue
      const { label, w } = node.data()
      plain.set(node.id(), { label, w, h: node.data('h') })
      const next = `${label}\n${amount > 0 && amount <= 6 && Number.isInteger(amount) ? '●'.repeat(amount) + ' ' : ''}${amount}`
      const size = measure(next, NODE_FONT)
      node.data({ label: next, w: Math.max(w, size.w + 32), h: size.h + 20 })
      node.toggleClass('used-up', amount === 0)
    }
    for (const id of ready) cy.getElementById('n:' + id).addClass('ready')
  })
  return () => {
    if (cy.destroyed()) return
    cy.batch(() => {
      for (const [id, data] of plain) cy.getElementById(id).data(data)
      cy.nodes().removeClass('ready used-up')
    })
  }
}

/** Dots move along the arrows: first into the process, then out of it */
export function showFlow(cy: Core, process: string): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const arcs = cy.getElementById('n:' + process).connectedEdges('[?isArc]')
  arcs.forEach((arc) => {
    const isInput = arc.target().id() === 'n:' + process
    const token = cy.add({
      group: 'nodes',
      data: { label: '', kind: 'token', w: 14, h: 14 },
      position: { ...arc.source().position() }
    })
    if (!isInput) token.style('opacity', 0)
    token
      .delay(isInput ? 0 : 450)
      .animate({ style: { opacity: 1 } }, { duration: 1 })
      .animate(
        { position: { ...arc.target().position() } },
        { duration: 450, easing: 'ease-in-out-quad', complete: () => token.remove() }
      )
  })
}

export function stopFlow(cy: Core): void {
  if (!cy.destroyed()) cy.nodes('[kind = "token"]').stop(true).remove()
}

/** Makes the drawing fit above something that covers the bottom */
export function fitAbove(cy: Core, coveredHeight: number): void {
  if (cy.nodes().empty()) return
  // Not boundingBox(), which makes cytoscape draw changed labels at their old size
  const edgesOf = (axis: 'x' | 'y', size: (n: cytoscape.NodeSingular) => number) => {
    const ends = cy
      .nodes()
      .map((n) => [n.position(axis) - size(n) / 2, n.position(axis) + size(n) / 2])
    return [Math.min(...ends.map((e) => e[0])), Math.max(...ends.map((e) => e[1]))]
  }
  const [x1, x2] = edgesOf('x', (n) => n.width())
  const [y1, y2] = edgesOf('y', (n) => n.height())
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
