/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { getLinesOfNode } from '@nodebook/core'
import type { CnlEdge, CnlNode } from '@nodebook/core'
import type { RunModel, RunState } from '@nodebook/core'
import { showNumber } from '@nodebook/core'
import type { Core, NodeSingular, StylesheetStyle } from 'cytoscape'
import type { Box, Positions } from './layout'

/** How processes are drawn on nodeBook pages and on the canvas */

/** What goes into a process and what comes out of it */
export const INPUT = 'has prior_state'
export const OUTPUT = 'has post_state'
export const isArc = (e: { name: string }): boolean => e.name === INPUT || e.name === OUTPUT

export const FONT = '"Noto Sans", "Noto Sans Devanagari", system-ui, sans-serif'
export const NODE_FONT = 16
export const LINK_FONT = 14
export const LINE_HEIGHT = 1.4
const BAR = { short: 16, long: 52 }

let pen: CanvasRenderingContext2D | undefined
export function measure(label: string, size: number, font = FONT): { w: number; h: number } {
  pen ??= document.createElement('canvas').getContext('2d')!
  const ruler = pen
  ruler.font = `${size}px ${font}`
  const lines = label.split('\n')
  return {
    w: Math.ceil(Math.max(...lines.map((l) => ruler.measureText(l).width))),
    h: Math.ceil(lines.length * size * LINE_HEIGHT)
  }
}

export function wrap(text: string, limit = 26): string {
  const lines = ['']
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1]
    if (last && last.length + word.length >= limit) lines.push(word)
    else lines[lines.length - 1] = last ? `${last} ${word}` : word
  }
  return lines.join('\n')
}

/** A dot for each piece. An empty line keeps the size of the box when it runs out. */
export const dots = (amount: number): string =>
  amount <= 0
    ? '\u00a0'
    : amount <= 6 && Number.isInteger(amount)
      ? '●'.repeat(amount)
      : `${amount}`

/** Map currency codes to their symbols. */
const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  JPY: '¥',
  CNY: '¥',
  PHP: '₱',
  KRW: '₩',
  THB: '฿',
  BRL: 'R$',
  ZAR: 'R',
  MXN: '$',
  CAD: 'C$',
  AUD: 'A$',
  CHF: 'CHF',
  SEK: 'kr',
  RUB: '₽',
  TRY: '₺',
  SAR: '﷼',
  AED: 'د.إ',
  NGN: '₦'
}

/** Resolve a currency code/symbol to its display symbol. */
export function resolveCurrencySymbol(currency: string | null): string {
  if (!currency) return '$'
  const upper = currency.toUpperCase()
  if (CURRENCY_SYMBOLS[upper]) return CURRENCY_SYMBOLS[upper]
  // If the user typed a symbol directly (e.g., "€"), use it as-is
  return currency
}

/** How much there is of something while processes run: dots, money, or a number */
export function amountText(
  model: RunModel,
  state: RunState,
  place: string,
  currency: string
): string {
  const amount = state.amounts.get(place) ?? 0
  if (model.kind === 'money')
    return `${amount < 0 ? '−' : ''}${currency}${Math.abs(amount).toFixed(2)}`
  const value = state.values.get(place)
  if (value !== undefined) return `= ${showNumber(value)}`
  return amount > 1 && amount <= 6 && Number.isInteger(amount)
    ? `${dots(amount)} ${amount}`
    : dots(amount)
}

/** What is written on an arrow into or out of a process */
export const arcText = (weight: number, currency: string | undefined): string =>
  currency !== undefined ? `${currency}${weight.toFixed(2)}` : weight === 1 ? '' : `×${weight}`

/** Nodes that only exist as the type of others, as in "# Citrate [Metabolite]" */
export function onlyTypes(text: string, nodes: CnlNode[]): Set<string> {
  const lines = text.split('\n')
  return new Set(
    nodes
      .filter((n) => {
        const { own, mentions } = getLinesOfNode(text, n.id)
        return (
          own.length === 0 &&
          mentions.length > 0 &&
          mentions.every((l) => lines[l].trimStart().startsWith('#'))
        )
      })
      .map((n) => n.id)
  )
}

export interface Frame {
  id: string
  title: string
  side: 'in' | 'out'
  members: string[]
}

const PROCESS_ROLES = new Set(['Transition', 'Transaction', 'Function'])

/** Puts each thing into the frame of the first process that it goes into or comes out of */
export function framesOf(nodes: CnlNode[], edges: CnlEdge[]): Frame[] {
  const frames = new Map<string, Frame>()
  const placed = new Set<string>()
  const roles = new Map(nodes.map((n) => [n.id, n.role]))
  for (const e of edges) {
    const role = roles.get(e.source_id)
    const target = roles.get(e.target_id)
    if (!isArc(e) || !role || !target) continue
    if (!PROCESS_ROLES.has(role) || PROCESS_ROLES.has(target) || placed.has(e.target_id)) continue
    placed.add(e.target_id)
    const side = e.name === INPUT ? 'in' : 'out'
    const id = `g:${side}:${e.source_id}`
    const isMoney = role === 'Transaction'
    const title = side === 'in' ? (isMoney ? 'Credits' : 'Inputs') : isMoney ? 'Debits' : 'Outputs'
    const frame = frames.get(id) ?? { id, title, side, members: [] }
    frame.members.push(e.target_id)
    frames.set(id, frame)
  }
  return [...frames.values()]
}

/** A process: a bar across the direction of flow, with its name next to it */
export function barData(name: string, isTall: boolean) {
  const { w, h } = measure(name, NODE_FONT)
  const [barW, barH] = isTall ? [BAR.long, BAR.short] : [BAR.short, BAR.long]
  return {
    label: name,
    kind: 'process',
    side: isTall ? 'right' : 'bottom',
    w: barW,
    h: barH,
    // Together with the name. The distance is from the middle of the bar to the middle of everything.
    boxW: isTall ? barW + w + 10 : Math.max(barW, w),
    boxH: isTall ? Math.max(barH, h) : barH + h + 8,
    dx: isTall ? (w + 10) / 2 : 0,
    dy: isTall ? 0 : (h + 8) / 2
  }
}

/**
 * Something that goes into a process or comes out of it
 *
 * @param shown how much there is of it, as text
 * @param amount decides about the border. Leave it out if it isn't known.
 */
export function placeData(name: string, shown: string, amount?: number) {
  const label = shown ? `${name}\n${shown}` : name
  const size = measure(label, NODE_FONT)
  const w = size.w + 24
  const h = size.h + 12
  return { label, plain: name, kind: 'place', w, h, boxW: w, boxH: h, amount: amount ?? -1 }
}

export function frameData(frame: Frame, members: Box[], isTall: boolean) {
  const { w, h } = packGroup(members, isTall)
  return {
    id: frame.id,
    label: frame.title,
    kind: 'frame',
    side: frame.side,
    members: frame.members,
    // Arrows come from above on tall screens
    titleW: isTall ? measure(frame.title, LINK_FONT).w : 0,
    titleX: isTall ? measure(frame.title, LINK_FONT).w / 2 + 10 - w / 2 : 0,
    w,
    h,
    boxW: w,
    boxH: h
  }
}

const PADDING = 14
const TITLE = 20
const MEMBER_GAP = 14

/** The size of the frame around the members, and where they are in it, seen from its middle */
export function packGroup(
  members: Box[],
  isRow: boolean
): { w: number; h: number; offsets: Positions } {
  const along = (b: Box) => (isRow ? b.w : b.h)
  const length =
    members.reduce((sum, b) => sum + along(b), 0) + MEMBER_GAP * Math.max(0, members.length - 1)
  const thickness = Math.max(...members.map((b) => (isRow ? b.h : b.w)))
  const offsets: Positions = new Map()
  let at = -length / 2
  for (const b of members) {
    const middle = at + along(b) / 2
    offsets.set(b.id, isRow ? { x: middle, y: TITLE / 2 } : { x: 0, y: middle + TITLE / 2 })
    at += along(b) + MEMBER_GAP
  }
  return {
    w: (isRow ? length : thickness) + 2 * PADDING,
    h: (isRow ? thickness : length) + 2 * PADDING + TITLE,
    offsets
  }
}

const LIGHT = {
  page: '#fbfcfb',
  text: '#16302b',
  bar: '#475569',
  place: ['#ffffff', '#334155', '#16302b'],
  empty: ['#f1f5f9', '#334155', '#475569'],
  in: ['#dbeafe', '#93c5fd', '#1e3a8a', '#3b82f6', '#2563eb'],
  out: ['#dcfce7', '#86efac', '#14532d', '#22c55e', '#16a34a']
}
const DARK: typeof LIGHT = {
  page: '#212529',
  text: '#e2e8f0',
  bar: '#94a3b8',
  place: ['#1e293b', '#94a3b8', '#e2e8f0'],
  empty: ['#0f172a', '#64748b', '#94a3b8'],
  in: ['#1e3a5f', '#3b82f6', '#93c5fd', '#60a5fa', '#93c5fd'],
  out: ['#14532d', '#22c55e', '#86efac', '#4ade80', '#86efac']
}

/** Styles for elements with the data that this file makes, and for links with flow = "in" or "out" */
export function processStyles(isDark: boolean): StylesheetStyle[] {
  const c = isDark ? DARK : LIGHT
  const common = {
    width: 'data(w)',
    height: 'data(h)',
    padding: '0px',
    label: 'data(label)',
    'text-wrap': 'wrap' as const,
    'text-max-width': '1000px',
    'text-halign': 'center' as const,
    'font-family': FONT,
    'font-size': NODE_FONT,
    'line-height': LINE_HEIGHT - 0.15
  }
  const frame = ([background, border, text]: string[]) => ({
    'background-color': background,
    'border-color': border,
    color: text
  })
  const arc = ([, , text, line, arrow]: string[]) => ({
    width: 2.5,
    'line-color': line,
    'target-arrow-color': arrow,
    'target-arrow-shape': 'triangle' as const,
    'font-family': FONT,
    'font-size': LINK_FONT,
    color: text,
    'text-rotation': 'none' as const,
    'text-margin-y': 0,
    'text-background-color': c.page,
    'text-background-opacity': 1,
    'text-background-padding': '3px'
  })
  return [
    {
      selector: 'node[kind = "process"]',
      style: {
        ...common,
        shape: 'rectangle',
        color: c.text,
        'background-color': c.bar,
        'border-width': 0,
        'text-valign': 'bottom',
        'text-margin-y': 6,
        'text-background-color': c.page,
        'text-background-opacity': 0.85,
        // The bar is narrow, so a tap on its name counts too
        'text-events': 'yes'
      }
    },
    {
      selector: 'node[kind = "process"][side = "right"]',
      style: {
        'text-valign': 'center',
        'text-halign': 'right',
        'text-margin-y': 0,
        'text-margin-x': 8
      }
    },
    {
      selector: 'node[kind = "place"]',
      style: {
        ...common,
        ...frame(c.place),
        shape: 'round-rectangle',
        'text-valign': 'center',
        'border-width': 2.5,
        'border-style': 'solid'
      }
    },
    {
      // Nothing of it is there
      selector: 'node[kind = "place"][amount = 0]',
      style: { ...frame(c.empty), 'border-style': 'dashed' }
    },
    {
      selector: 'node[kind = "frame"]',
      style: {
        ...common,
        ...frame(c.in),
        shape: 'round-rectangle',
        'z-index-compare': 'manual',
        'z-index': -1,
        'background-opacity': 0.45,
        'border-width': 1.5,
        'border-style': 'dashed',
        'text-margin-x': 'data(titleX)' as unknown as number,
        'text-margin-y': 20,
        'text-valign': 'top',
        'font-size': LINK_FONT
      }
    },
    { selector: 'node[kind = "frame"][side = "out"]', style: frame(c.out) },
    { selector: 'edge[flow = "in"]', style: arc(c.in) },
    { selector: 'edge[flow = "out"]', style: arc(c.out) },
    {
      selector: 'node.ready',
      style: { 'background-color': '#16a34a', 'border-color': '#15803d', 'border-width': 2 }
    },
    {
      selector: 'node[?isFunction]',
      style: { 'background-color': '#7c3aed', 'border-color': '#5b21b6' }
    },
    {
      selector: 'node[kind = "token"]',
      style: {
        shape: 'ellipse',
        width: 14,
        height: 14,
        padding: '0px',
        label: '',
        'background-color': '#d1495b',
        'border-width': 0,
        events: 'no',
        'z-index': 20
      }
    }
  ]
}

const isFrame = (element: unknown): boolean => (element as NodeSingular).data?.('kind') === 'frame'

/** Whether a tap hit no node and no link. Frames count as empty space. */
export const isEmptySpace = (cy: Core, target: unknown): boolean => target === cy || isFrame(target)

const resizeFrame = (frame: NodeSingular, w: number, h: number): void => {
  const titleW = frame.data('titleW') as number
  frame.data({ w, h, titleX: titleW > 0 ? titleW / 2 + 10 - w / 2 : 0 })
}

/** Gives frames the size that the layout expects */
export function resetFrames(cy: Core): void {
  cy.nodes('[kind = "frame"]').forEach((f) => resizeFrame(f, f.data('boxW'), f.data('boxH')))
}

/** Draws a frame around the places where its members are now */
function fitFrame(cy: Core, frame: NodeSingular): void {
  const members = (frame.data('members') as string[])
    .map((id) => cy.getElementById(id))
    .filter((m) => m.nonempty())
  if (members.length === 0) return
  const edge = (pick: (...values: number[]) => number, axis: 'x' | 'y', half: number) =>
    pick(
      ...members.map((m) => m.position(axis) + half * (axis === 'x' ? m.data('w') : m.data('h')))
    )
  const x1 = edge(Math.min, 'x', -0.5) - PADDING
  const x2 = edge(Math.max, 'x', 0.5) + PADDING
  const y1 = edge(Math.min, 'y', -0.5) - PADDING - TITLE
  const y2 = edge(Math.max, 'y', 0.5) + PADDING
  resizeFrame(frame, x2 - x1, y2 - y1)
  frame.position({ x: (x1 + x2) / 2, y: (y1 + y2) / 2 })
}

export function fitFrames(cy: Core): void {
  cy.nodes('[kind = "frame"]').forEach((frame) => fitFrame(cy, frame))
}

/** A frame follows the things in it, and takes them along when it is dragged itself */
export function connectFrames(cy: Core): void {
  let last = { x: 0, y: 0 }
  cy.on('grab', 'node[kind = "frame"]', (e) => {
    last = { ...e.target.position() }
  })
  cy.on('drag', 'node[kind = "frame"]', (e) => {
    const frame = e.target as NodeSingular
    const now = { ...frame.position() }
    const shift = { x: now.x - last.x, y: now.y - last.y }
    last = now
    cy.batch(() => {
      for (const id of frame.data('members') as string[]) cy.getElementById(id).shift(shift)
    })
  })
  cy.on('drag', 'node[kind = "place"]', (e) => {
    const id = e.target.id()
    cy.nodes('[kind = "frame"]').forEach((frame) => {
      if ((frame.data('members') as string[]).includes(id)) fitFrame(cy, frame)
    })
  })
}

/** Dots move along the arrows: first into the process, then out of it */
export function showFlow(cy: Core, process: string): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const arcs = cy.getElementById(process).connectedEdges('[?isArc]')
  arcs.forEach((arc) => {
    const isInput = arc.target().id() === process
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
