/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { isolateHistory, redo, undo } from '@codemirror/commands'
import { EditorView } from '@codemirror/view'
import type {
  CnlEdit,
  CnlEditFailure,
  CnlEditOptions,
  RunModel,
  RunResult,
  RunState,
  StructuralType
} from '@nodebook/core'
import {
  addMore,
  buildRunModel,
  editCnl,
  getLinesOfNode,
  getLinesOfRelation,
  getMergedSchemas,
  getUnreadLines,
  runAll,
  runOnce
} from '@nodebook/core'
import { buildNodeBookInBlockCompletions, cnlLanguageDescription } from '@nodebook/react'
import { autocompletion } from '@codemirror/autocomplete'
import CodeMirror from '@uiw/react-codemirror'
import type { Core, NodeSingular } from 'cytoscape'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowClockwise as IconRedo,
  ArrowCounterclockwise as IconUndo,
  PlayFill as IconRun,
  PlusLg as IconPlus,
  ThreeDotsVertical as IconMore
} from 'react-bootstrap-icons'
import { EXAMPLES } from './examples'
import { Form } from './form'
import type { FormField } from './form'
import { createGraph, fitAbove, savePicture, showAmounts, showView, THINGS, uncover } from './graph'
import { isEmptySpace, showFlow, stopFlow } from '@nodebook/react/layout'
import type { Point } from '@nodebook/react/layout'
import { lineMarks, setMarks } from './line-marks'
import { Menu } from './menu'
import { download, fileNameFor, findPages, writePage } from './page'
import type { Page } from './page'
import { GUIDE, LOGIN, SITE, useSession } from './session'
import type { MenuGroup } from './menu'
import { codeBlock, newPageAddress, pageContent, textFromHash } from './share'
import {
  attributeRef,
  buildView,
  INPUT,
  OUTPUT,
  readable,
  reasonsFor,
  relationRef,
  sentenceParts,
  stateNameOf,
  valueText
} from './view'
import type { View } from './view'

const STORAGE_KEY = 'nodebook-canvas-prototype'

const PAGE_KEY = 'nodebook-canvas-page'
const SAVED_KEY = 'nodebook-canvas-saved'

const MESSAGES: Record<CnlEditFailure, string> = {
  'invalid-name': 'This name can’t be used. Leave out ; < > [ ] ( ) * and numbers at the start.',
  'not-found': 'This is no longer in the text.',
  exists: 'This is already in the graph.',
  'mind-map': 'This belongs to a mind-map list.',
  unsafe: 'This can’t be changed on the canvas yet. Please change it in the text.'
}

interface OpenForm {
  title: string
  fields: FormField[]
  submitLabel: string
  note?: string
  danger?: boolean
  at?: Point
  onSubmit: (values: Record<string, string>) => void
}

/** Where a handle is drawn, in pixels of the canvas */
interface Anchor {
  node: string
  x: number
  y: number
}

/** Not `renderedBoundingBox`: asking for it while a label changes makes Cytoscape draw the label with its old size. */
const screenBoxOf = (n: NodeSingular) => {
  const { x, y } = n.renderedPosition()
  return {
    x1: x - n.renderedWidth() / 2,
    x2: x + n.renderedWidth() / 2,
    y1: y - n.renderedHeight() / 2,
    y2: y + n.renderedHeight() / 2
  }
}

/** The same limit as in canvas.scss */
const isSmallScreen = () => window.matchMedia('(max-width: 760px)').matches

const extensions = [
  cnlLanguageDescription.support!,
  autocompletion({ override: buildNodeBookInBlockCompletions(), activateOnTyping: true }),
  EditorView.lineWrapping,
  lineMarks
]

const loadItem = (key: string): string | undefined => {
  try {
    return localStorage.getItem(key) ?? undefined
  } catch {
    return undefined
  }
}
const loadText = (): string => loadItem(STORAGE_KEY) ?? ''

const loadPage = (): Page | undefined => {
  try {
    return (JSON.parse(localStorage.getItem(PAGE_KEY) ?? 'null') as Page | null) ?? undefined
  } catch {
    return undefined
  }
}

const RUN_HINTS = {
  amounts: 'Tap a process to run it. Tap anything else to add more of it.',
  money: 'Tap a transaction to record it. The balances change.',
  numbers: 'Tap a function to calculate. Tap a number to make it bigger.'
}

const TYPES: { value: StructuralType; label: string; example: string }[] = [
  { value: 'class', label: 'a kind of thing', example: 'whale' },
  { value: 'individual', label: 'one particular thing', example: 'Asha' },
  { value: 'Transition', label: 'a process', example: 'burning' }
]

export const CanvasApp: React.FC = () => {
  const [text, setText] = useState(loadText)
  /** The markdown file that this graph was opened from */
  const [page, setPage] = useState(loadPage)
  /** The text that was last saved outside of this browser */
  const [savedText, setSavedText] = useState(() => loadItem(SAVED_KEY))
  const [isWarningHidden, setIsWarningHidden] = useState(false)
  /** A new editor for every opened file, so that undo can't bring the graph of one file into another one */
  const [editorKey, setEditorKey] = useState(0)
  const session = useSession()
  const filePicker = useRef<HTMLInputElement>(null)
  const [states, setStates] = useState<Record<string, string>>({})
  const [chosen, setChosen] = useState<string>()
  const [form, setForm] = useState<OpenForm>()
  const [message, setMessage] = useState<string>()
  const [showConclusions, setShowConclusions] = useState(false)
  const [showText, setShowText] = useState(true)
  /** Small screens show either the graph or the text */
  const [tab, setTab] = useState<'graph' | 'text'>('graph')
  const [connectFrom, setConnectFrom] = useState<string>()
  const [anchor, setAnchor] = useState<Anchor>()
  const [thread, setThread] = useState<{ from: Point; to: Point }>()

  const editor = useRef<EditorView | null>(null)
  const host = useRef<HTMLDivElement>(null)
  const cyRef = useRef<Core | null>(null)
  const hovered = useRef<string | undefined>(undefined)
  const dragging = useRef(false)
  const birthplace = useRef<Point | undefined>(undefined)

  const view = useMemo(() => buildView(text, states), [text, states])
  const nodeId = chosen?.startsWith('n:') ? chosen.slice(2) : undefined
  const node = view.nodes.find((n) => n.id === nodeId)
  const edge = view.edges.find((e) => 'e:' + e.id === chosen)
  const conclusion = showConclusions ? view.inferred.find((e) => 'i:' + e.id === chosen) : undefined
  const nameOf = (id: string) => view.nodes.find((n) => n.id === id)?.name ?? id
  /** Trying out the processes. Every change of the graph ends it, because then the amounts mean nothing. */
  const [run, setRun] = useState<{ view: View; state: RunState; news: string }>()
  const model = useMemo(() => buildRunModel(view), [view])
  const running = model && run?.view === view ? run : undefined
  const startRun = () => {
    if (!model) return
    setForm(undefined)
    setMessage(undefined)
    setConnectFrom(undefined)
    setChosen(undefined)
    setTab('graph')
    if (cyRef.current) stopFlow(cyRef.current)
    setRun({ view, state: model.start, news: RUN_HINTS[model.kind] })
  }
  const runningNow = useRef(running)
  runningNow.current = running
  // Calculating takes a moment, so the next tap has to wait for the result of the last one
  const runQueue = useRef<Promise<void>>(Promise.resolve())
  const change = (next: (model: RunModel, state: RunState) => RunResult | Promise<RunResult>) => {
    const step = async () => {
      const now = runningNow.current
      if (!model || now?.view !== view) return
      const result = await next(model, now.state)
      if (runningNow.current?.view !== view) return
      const changed = { view, state: result.state ?? now.state, news: result.news }
      runningNow.current = changed
      setRun(changed)
    }
    runQueue.current = runQueue.current
      .then(step)
      .catch((error) => console.error('Running failed', error))
  }
  const runProcess = (id: string) =>
    change(async (model, state) => {
      const result = await runOnce(model, state, id)
      if (result.state && cyRef.current) showFlow(cyRef.current, 'n:' + id)
      return result
    })
  const stateOf = (id: string) => {
    const wanted = states[id]
    return view.nodes.find((n) => n.id === id)?.morphs.some((m, i) => i > 0 && m.name === wanted)
      ? wanted
      : undefined
  }

  /* ----- changing the text: the only way in which the canvas changes anything ----- */

  const replaceText = useCallback((change: { from: number; to: number; insert: string }) => {
    editor.current?.dispatch({
      changes: change,
      annotations: isolateHistory.of('full'),
      userEvent: 'input.canvas'
    })
  }, [])

  /** @return whether the edit was possible right away */
  const apply = (edit: CnlEdit, options?: CnlEditOptions, place?: Point): boolean => {
    const current = editor.current?.state.doc.toString() ?? text
    const result = editCnl(current, edit, options)
    setMessage(undefined)
    setForm(undefined)
    if (result.ok) {
      birthplace.current = place
      replaceText(result.change)
      if (
        edit.type === 'renameNode' ||
        edit.type === 'deleteNode' ||
        edit.type === 'deleteRelation' ||
        edit.type === 'renameRelation' ||
        // The details would cover the new relation
        (edit.type === 'addRelation' && isSmallScreen())
      ) {
        setChosen(undefined)
      }
      return true
    }
    if (result.reason === 'exists' && edit.type === 'renameNode') {
      setForm({
        title: `“${edit.name}” is already in the graph`,
        note: `Should “${nameOf(edit.node)}” and “${edit.name}” become one?`,
        fields: [],
        submitLabel: 'Make them one',
        onSubmit: () => apply({ ...edit, merge: true }, options)
      })
    } else if (result.reason === 'mind-map') {
      setForm({
        title: 'This is part of a mind-map list',
        note: 'A list has one relation for all its branches. To change this, the list is rewritten as ordinary sentences. The graph stays the same.',
        fields: [],
        submitLabel: 'Rewrite the list and change it',
        onSubmit: () => apply(edit, { convertMindMaps: true })
      })
    } else {
      setMessage(MESSAGES[result.reason])
    }
    return false
  }

  /* ----- forms ----- */

  const relationNames = useMemo(() => {
    const used = new Map<string, number>()
    for (const e of view.edges) used.set(e.name, (used.get(e.name) ?? 0) + 1)
    const fromPage = [...used].sort((a, b) => b[1] - a[1]).map(([name]) => name)
    const fromSchema = getMergedSchemas().relationTypes.map((r) => r.name)
    return [
      ...new Set([
        ...fromPage,
        'is_a',
        'part_of',
        'has',
        'made of',
        'lives in',
        'causes',
        ...fromSchema
      ])
    ]
  }, [view])
  const relationField = (value = ''): FormField => ({
    name: 'relation',
    label: 'How are they related?',
    placeholder: 'is a, eats, lives in …',
    value,
    suggestions: relationNames,
    chips: 6
  })

  const askNode = (place?: Point, at?: Point) =>
    setForm({
      title: 'New node',
      at,
      fields: [
        { name: 'name', label: 'Name', placeholder: 'Whale' },
        {
          name: 'type',
          label: 'This is',
          value: 'class',
          options: TYPES.map((type) => ({
            value: type.value,
            label: `${type.label} (${type.example})`
          }))
        }
      ],
      submitLabel: 'Add',
      onSubmit: (v) =>
        apply(
          { type: 'addNode', name: v.name, nodeType: v.type as StructuralType },
          undefined,
          place
        )
    })

  const isProcess = (id: string | undefined) =>
    view.nodes.some((n) => n.id === id && n.role === 'Transition')

  /** What goes into a process and what comes out of it, no matter in which direction the line was drawn */
  const askPart = (
    process: string,
    thing: string | undefined,
    isInput: boolean,
    place?: Point,
    at?: Point
  ) =>
    setForm({
      title: thing ? `${nameOf(thing)} and ${nameOf(process)}` : `A part of ${nameOf(process)}`,
      at,
      fields: [
        ...(thing
          ? []
          : [
              {
                name: 'target',
                label: 'What?',
                placeholder: 'New or existing node',
                suggestions: view.nodes.map((n) => n.name)
              }
            ]),
        partField(process, isInput ? INPUT : OUTPUT),
        {
          name: 'amount',
          label: 'How many? (1 if it doesn’t matter)',
          value: '1',
          when: (v) => v.part !== 'other'
        },
        { ...relationField(), when: (v) => v.part === 'other' }
      ],
      submitLabel: 'Connect',
      onSubmit: (v) => {
        const existing =
          thing ??
          view.nodes.find((n) => n.name.toLowerCase() === v.target.trim().toLowerCase())?.id
        const isOther = v.part === 'other'
        apply(
          {
            type: 'addRelation',
            source: process,
            name: isOther ? v.relation : v.part,
            targetName: existing ?? v.target,
            weight: isOther ? 1 : Number(v.amount.replace(',', '.')),
            morph: stateOf(process)
          },
          undefined,
          place
        )
      }
    })
  const partField = (process: string, value: string): FormField => ({
    name: 'part',
    label: `In “${nameOf(process)}” it …`,
    value: value === INPUT ? 'input' : value === OUTPUT ? 'output' : 'other',
    options: [
      { value: 'input', label: 'goes in' },
      { value: 'output', label: 'comes out' },
      { value: 'other', label: 'has another relation' }
    ]
  })

  const askRelation = (source: string, target: string | undefined, place?: Point, at?: Point) => {
    if (isProcess(source) && !isProcess(target)) return askPart(source, target, false, place, at)
    if (target && isProcess(target) && !isProcess(source))
      return askPart(target, source, true, place, at)
    setForm({
      title: target ? `${nameOf(source)} → ${nameOf(target)}` : `${nameOf(source)} → …`,
      at,
      fields: [
        relationField(),
        ...(target
          ? []
          : [
              {
                name: 'target',
                label: 'To what?',
                placeholder: 'New or existing node',
                suggestions: view.nodes.map((n) => n.name)
              }
            ])
      ],
      submitLabel: 'Connect',
      onSubmit: (v) => {
        const existing =
          target ??
          view.nodes.find((n) => n.name.toLowerCase() === v.target.trim().toLowerCase())?.id
        apply(
          {
            type: 'addRelation',
            source,
            name: v.relation,
            targetName: existing ?? v.target,
            morph: stateOf(source)
          },
          undefined,
          place
        )
      }
    })
  }

  const askState = (id: string) =>
    setForm({
      title: `New state of ${nameOf(id)}`,
      note: 'The same thing can be different at another time or place. What you add to a state is true only in that state.',
      fields: [
        { name: 'name', label: 'Name of the state', placeholder: 'young, hot, in winter …' }
      ],
      submitLabel: 'Add state',
      onSubmit: (v) => {
        if (apply({ type: 'addMorph', node: id, name: v.name })) {
          setStates({ ...states, [id]: v.name.trim() })
          setMessage(
            `You now see ${nameOf(id)} in the state “${v.name.trim()}”. Connect it or add properties.`
          )
        }
      }
    })

  const removeState = (id: string, name: string) =>
    setForm({
      title: `Delete the state “${name}”?`,
      note: 'Everything that is said about this state is deleted too.',
      fields: [],
      submitLabel: 'Delete',
      danger: true,
      onSubmit: () => {
        if (apply({ type: 'deleteMorph', node: id, name })) setStates({ ...states, [id]: '' })
      }
    })

  const askRenameNode = (id: string, at?: Point) =>
    setForm({
      title: 'Rename',
      note: 'The name changes everywhere in the text.',
      at,
      fields: [
        { name: 'name', label: 'Name', value: view.nodes.find((n) => n.id === id)?.base_name }
      ],
      submitLabel: 'Rename',
      onSubmit: (v) => apply({ type: 'renameNode', node: id, name: v.name })
    })

  const askRenameRelation = (id: string, at?: Point) => {
    const found = view.edges.find((e) => e.id === id)
    if (!found) return
    if (isProcess(found.source_id) && !isProcess(found.target_id)) {
      setForm({
        title: `${nameOf(found.target_id)} and ${nameOf(found.source_id)}`,
        at,
        fields: [
          partField(found.source_id, found.name),
          {
            ...relationField([INPUT, OUTPUT].includes(found.name) ? '' : found.name),
            when: (v) => v.part === 'other'
          }
        ],
        submitLabel: 'Change',
        onSubmit: (v) =>
          apply({
            type: 'renameRelation',
            relation: relationRef(view, found),
            name: v.part === 'other' ? v.relation : v.part
          })
      })
      return
    }
    setForm({
      title: `${nameOf(found.source_id)} → ${nameOf(found.target_id)}`,
      at,
      fields: [relationField(found.name)],
      submitLabel: 'Change',
      onSubmit: (v) =>
        apply({ type: 'renameRelation', relation: relationRef(view, found), name: v.relation })
    })
  }

  const askProperty = (id: string, index?: number) => {
    const own = view.attributes.filter((a) => a.source_id === id)
    const old = index === undefined ? undefined : own[index]
    setForm({
      title: old ? `Property of ${nameOf(id)}` : `New property of ${nameOf(id)}`,
      note: 'Write a unit between stars: 30 *m*',
      fields: [
        {
          name: 'name',
          label: 'Property',
          placeholder: 'colour',
          value: old?.name,
          suggestions: [...new Set(view.attributes.map((a) => a.name))]
        },
        { name: 'value', label: 'Value', placeholder: 'grey', value: old && valueText(old) }
      ],
      submitLabel: old ? 'Change' : 'Add',
      onSubmit: (v) =>
        apply(
          old
            ? {
                type: 'updateAttribute',
                attribute: attributeRef(view, old),
                name: v.name,
                value: v.value
              }
            : { type: 'addAttribute', node: id, name: v.name, value: v.value, morph: stateOf(id) }
        )
    })
  }

  const removeNode = (id: string) => {
    const { own, mentions } = getLinesOfNode(text, id)
    const remove = () => apply({ type: 'deleteNode', node: id })
    if (own.length + mentions.length <= 1) return void remove()
    const lines = text.split('\n')
    setForm({
      title: `Delete ${nameOf(id)}?`,
      note:
        'These lines are removed or changed:\n' +
        [...own, ...mentions].map((l) => lines[l].trim()).join('\n'),
      fields: [],
      submitLabel: 'Delete',
      danger: true,
      onSubmit: remove
    })
  }

  const removeChosen = () => {
    if (node) removeNode(node.id)
    else if (edge) apply({ type: 'deleteRelation', relation: relationRef(view, edge) })
  }

  /* ----- the drawing ----- */

  // Cytoscape keeps its listeners for the whole lifetime, so they go through a ref to the latest functions
  type TapHandler = (id: string | undefined, place: Point, at: Point) => void
  const handlers = useRef<{ tap?: TapHandler; doubleTap?: TapHandler }>({})
  handlers.current = {
    tap: (id, place, at) => {
      if (running) {
        const target = id?.startsWith('n:') ? id.slice(2) : undefined
        if (!target || !model) return
        if (model.processes.includes(target)) runProcess(target)
        else if (model.places.has(target)) change((m, state) => addMore(m, state, target))
        return
      }
      if (connectFrom) {
        setConnectFrom(undefined)
        if (id === undefined) askRelation(connectFrom, undefined, place, at)
        else if (id.startsWith('n:') && id.slice(2) !== connectFrom)
          askRelation(connectFrom, id.slice(2), undefined, at)
        return
      }
      setForm(undefined)
      setMessage(undefined)
      setChosen(id)
    },
    doubleTap: (id, place, at) => {
      if (running) return
      if (connectFrom) return
      if (id === undefined) askNode(place, at)
      else if (id.startsWith('n:')) askRenameNode(id.slice(2), at)
      else if (id.startsWith('e:')) askRenameRelation(id.slice(2), at)
    }
  }
  const chosenRef = useRef(chosen)
  chosenRef.current = chosen

  const isRunning = useRef(false)
  isRunning.current = running !== undefined

  const placeHandle = useCallback(() => {
    const cy = cyRef.current
    if (!cy || dragging.current) return
    if (isRunning.current) return setAnchor(undefined)
    const id =
      hovered.current ?? (chosenRef.current?.startsWith('n:') ? chosenRef.current : undefined)
    const target = id ? cy.getElementById(id) : undefined
    if (!id || !target?.nonempty()) {
      setAnchor(undefined)
      return
    }
    const box = screenBoxOf(target)
    const next = { node: id.slice(2), x: Math.round(box.x2), y: Math.round((box.y1 + box.y2) / 2) }
    setAnchor((old) =>
      old && old.node === next.node && old.x === next.x && old.y === next.y ? old : next
    )
  }, [])

  useEffect(() => {
    const cy = createGraph(host.current!)
    cyRef.current = cy
    if (import.meta.env.DEV) Object.assign(window, { cy })
    let leaving: ReturnType<typeof setTimeout> | undefined
    cy.on('tap', (e) =>
      handlers.current.tap?.(
        isEmptySpace(cy, e.target) ? undefined : e.target.id(),
        { ...e.position },
        { ...e.renderedPosition }
      )
    )
    cy.on('dbltap', (e) =>
      handlers.current.doubleTap?.(
        isEmptySpace(cy, e.target) ? undefined : e.target.id(),
        { ...e.position },
        { ...e.renderedPosition }
      )
    )
    cy.on('mouseover', THINGS, (e) => {
      clearTimeout(leaving)
      hovered.current = e.target.id()
      placeHandle()
    })
    cy.on('mouseout', THINGS, () => {
      leaving = setTimeout(() => {
        hovered.current = undefined
        placeHandle()
      }, 600)
    })
    cy.on('render', placeHandle)
    const observer = new ResizeObserver(() => cy.resize())
    observer.observe(host.current!)
    return () => {
      clearTimeout(leaving)
      observer.disconnect()
      cy.destroy()
    }
  }, [placeHandle])

  const card = useRef<HTMLElement>(null)
  useEffect(() => {
    if (chosen?.startsWith('n:') && !form && cyRef.current && card.current && isSmallScreen()) {
      uncover(cyRef.current, chosen, card.current.offsetHeight)
    }
  }, [chosen, form])

  const isTyping = useRef(false)
  useEffect(() => {
    const show = () => {
      const place = birthplace.current
      birthplace.current = undefined
      if (cyRef.current)
        void showView(cyRef.current, view, { conclusions: showConclusions, birthplace: place })
    }
    if (!isTyping.current) return show()
    isTyping.current = false
    const timer = setTimeout(show, 500)
    return () => clearTimeout(timer)
  }, [view, showConclusions])

  // After the effect that shows the view, because that one writes the plain labels
  useEffect(() => {
    const cy = cyRef.current
    if (!cy || !running || !model) return
    return showAmounts(cy, model, running.state, view.currency)
  }, [running, model, showConclusions])

  useEffect(() => {
    const cy = cyRef.current
    if (!cy || !running) return
    placeHandle()
    const fit = () =>
      requestAnimationFrame(() => {
        if (cy.destroyed()) return
        cy.resize()
        fitAbove(cy, isRunning.current ? (card.current?.offsetHeight ?? 0) : 80)
      })
    // When the warning has made room
    fit()
    return () => {
      stopFlow(cy)
      fit()
    }
    // Only at the start and at the end
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running === undefined])

  useEffect(() => {
    const cy = cyRef.current
    cy?.elements().removeClass('chosen')
    if (chosen) cy?.getElementById(chosen).addClass('chosen')
    placeHandle()
  }, [chosen, view, showConclusions, placeHandle])

  const unread = useMemo(() => getUnreadLines(text), [text])
  useEffect(() => {
    const own = node ? getLinesOfNode(text, node.id) : undefined
    const marked = own ? [...own.own, ...own.mentions] : edge ? getLinesOfRelation(text, edge) : []
    const target = editor.current
    if (!target) return
    target.dispatch({ effects: setMarks.of({ chosen: marked, unread }) })
    if (marked.length > 0 && !target.hasFocus) {
      target.dispatch({
        effects: EditorView.scrollIntoView(
          target.state.doc.line(Math.min(marked[0] + 1, target.state.doc.lines)).from,
          { y: 'center' }
        )
      })
    }
  }, [text, node, edge, unread])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, text)
      if (page) localStorage.setItem(PAGE_KEY, JSON.stringify(page))
      else localStorage.removeItem(PAGE_KEY)
      if (savedText !== undefined) localStorage.setItem(SAVED_KEY, savedText)
    } catch {
      setMessage('This browser doesn’t allow saving. Save a file before you close the page.')
    }
  }, [text, page, savedText])

  /* ----- dragging a new link out of the handle ----- */

  const pointIn = (e: React.PointerEvent): Point => {
    const box = host.current!.getBoundingClientRect()
    return { x: e.clientX - box.x, y: e.clientY - box.y }
  }
  const nodeAt = (p: Point): string | undefined =>
    cyRef.current
      ?.nodes(THINGS)
      .filter((n) => {
        const b = screenBoxOf(n)
        return p.x >= b.x1 && p.x <= b.x2 && p.y >= b.y1 && p.y <= b.y2
      })
      .last()
      ?.id()
      ?.slice(2)
  const endDrag = () => {
    dragging.current = false
    setThread(undefined)
    cyRef.current?.nodes().removeClass('goal')
    placeHandle()
  }
  const handleEvents = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      dragging.current = true
      setForm(undefined)
      setThread({ from: { x: anchor!.x, y: anchor!.y }, to: pointIn(e) })
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!dragging.current) return
      const to = pointIn(e)
      setThread((t) => t && { ...t, to })
      const goal = nodeAt(to)
      cyRef.current?.nodes().removeClass('goal')
      if (goal && goal !== anchor?.node) cyRef.current?.getElementById('n:' + goal).addClass('goal')
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!dragging.current || !anchor) return
      const to = pointIn(e)
      const goal = nodeAt(to)
      const source = anchor.node
      const moved = Math.hypot(to.x - anchor.x, to.y - anchor.y) > 30
      endDrag()
      if (!moved) {
        setChosen('n:' + source)
        setConnectFrom(source)
        return
      }
      if (goal === source) return
      const cy = cyRef.current!
      const place = { x: (to.x - cy.pan().x) / cy.zoom(), y: (to.y - cy.pan().y) / cy.zoom() }
      askRelation(source, goal, goal ? undefined : place, to)
    },
    onPointerCancel: endDrag
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (
      e.target instanceof HTMLElement &&
      e.target.closest('input, select, .cm-editor, form, .menu')
    ) {
      if (e.key === 'Escape') setForm(undefined)
      return
    }
    const key = e.key.toLowerCase()
    if (e.key === 'Escape') {
      setForm(undefined)
      setConnectFrom(undefined)
      setChosen(undefined)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      removeChosen()
    } else if ((e.ctrlKey || e.metaKey) && (key === 'z' || key === 'y') && editor.current) {
      e.preventDefault()
      if (key === 'y' || e.shiftKey) redo(editor.current)
      else undo(editor.current)
    }
  }

  // On the window, because a click on the drawing leaves the focus outside of the app
  const keyHandler = useRef(onKeyDown)
  keyHandler.current = onKeyDown
  useEffect(() => {
    const listen = (e: KeyboardEvent) => keyHandler.current(e)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  const replaceAll = (next: string) => {
    setChosen(undefined)
    setForm(undefined)
    setStates({})
    setPage(undefined)
    replaceText({ from: 0, to: editor.current?.state.doc.length ?? 0, insert: next })
  }

  const copyBlock = async (
    success = 'Copied. Paste it into any markdown page: nodeBook, Discourse, Logseq or Obsidian.'
  ) => {
    try {
      await navigator.clipboard.writeText(codeBlock(text))
      setMessage(success)
    } catch {
      setMessage('The browser didn’t allow copying. Select the text and copy it from there.')
    }
  }

  const isEmpty = text.trim() === ''
  const defaultTitle = view.nodes[0]?.name

  const saveFile = () => {
    const save = (name: string, content: string) => {
      download(name, new Blob([content], { type: 'text/markdown;charset=utf-8' }))
      setSavedText(text)
      setMessage(
        `Saved as “${name}”. Look in the downloads of this device. You can open it here again.`
      )
    }
    if (page) return save(page.name, writePage(page, text))
    setTab('graph')
    setForm({
      title: 'Save as a file',
      note: 'A markdown file on this device. You can open it here again.',
      fields: [{ name: 'title', label: 'Title', value: defaultTitle }],
      submitLabel: 'Save file',
      onSubmit: (v) => {
        setForm(undefined)
        save(fileNameFor(v.title), pageContent(v.title, text))
      }
    })
  }

  const openPage = (next: Page) => openText(next.text, next)
  const openText = (nextText: string, nextPage?: Page) => {
    setForm(undefined)
    setChosen(undefined)
    setStates({})
    setPage(nextPage)
    setText(nextText)
    setSavedText(nextText)
    setEditorKey((key) => key + 1)
    setTab('graph')
  }

  const isAtRisk = !isEmpty && text !== savedText

  // A page sent its graph here with "Open in canvas"
  useEffect(() => {
    const sent = textFromHash(window.location.hash)
    if (sent === undefined) return
    // Otherwise a reload would bring the original back and lose the changes
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    if (sent.trim() === text.trim()) return
    const open = () => {
      openText(sent)
      setMessage('This is your own copy. Change it as you like, the page stays as it is.')
    }
    if (!isAtRisk) return open()
    setForm({
      title: 'Open a copy of this graph?',
      note: 'The graph that is on the canvas now isn’t saved. The copy replaces it. To keep your graph, cancel and save it first.',
      fields: [],
      submitLabel: 'Replace my graph',
      danger: true,
      onSubmit: open
    })
    // Only when the canvas is opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const openFile = async (file: File) => {
    let markdown: string
    try {
      markdown = await file.text()
    } catch {
      setMessage('This file can’t be read.')
      return
    }
    const pages = findPages(file.name, markdown)
    if (pages.length === 0) {
      setMessage(`There is no nodeBook graph in “${file.name}”.`)
      return
    }
    if (pages.length === 1 && !isAtRisk) return openPage(pages[0])
    const labelOf = (p: Page, i: number) => {
      const names = buildView(p.text, {})
        .nodes.slice(0, 3)
        .map((n) => n.name)
      return `${i + 1}. ${names.join(', ') || 'empty'}`
    }
    setTab('graph')
    setForm({
      title: `Open “${file.name}”`,
      note: isAtRisk
        ? 'The graph that is on the canvas now isn’t saved. Opening the file replaces it.'
        : undefined,
      fields:
        pages.length > 1
          ? [
              {
                name: 'index',
                label: 'Which graph?',
                value: '0',
                options: pages.map((p, i) => ({ value: String(i), label: labelOf(p, i) }))
              }
            ]
          : [],
      submitLabel: isAtRisk ? 'Replace my graph' : 'Open',
      danger: isAtRisk,
      onSubmit: (v) => openPage(pages[Number(v.index ?? 0)])
    })
  }

  const askPage = () => {
    setTab('graph')
    setForm({
      title: 'Save as a new nodeBook page',
      note:
        (session.state === 'guest'
          ? 'You are not logged in. The page will not be in your list of pages, so keep its address, or log in first.\n'
          : session.state === 'user'
            ? `The page will belong to ${session.name}.\n`
            : '') + 'It opens in a new tab. Later changes on this canvas don’t change the page.',
      fields: page ? [] : [{ name: 'title', label: 'Title of the page', value: defaultTitle }],
      submitLabel: 'Save page',
      onSubmit: (v) => {
        setForm(undefined)
        setSavedText(text)
        const address = newPageAddress(
          SITE,
          page ? writePage(page, text) : pageContent(v.title, text)
        )
        if (address) {
          window.open(address, '_blank', 'noopener')
          return
        }
        void copyBlock(
          'This graph is too long to send directly, so it was copied. Paste it into the new page.'
        )
        window.open(
          newPageAddress(SITE, `# ${(v.title ?? page?.name ?? '').trim()}\n\n`),
          '_blank',
          'noopener'
        )
      }
    })
  }

  const arrange = () =>
    cyRef.current &&
    void showView(cyRef.current, view, { conclusions: showConclusions, force: true })
  const picture = (format: 'png' | 'jpg' | 'svg', hint: string) => ({
    label: `Picture (${format.toUpperCase()})`,
    hint,
    disabled: view.nodes.length === 0,
    onSelect: () => cyRef.current && void savePicture(cyRef.current, format)
  })
  const startGroup: MenuGroup = {
    title: 'Start with',
    items: [
      {
        label: 'An empty canvas',
        hint: 'Undo brings the old graph back',
        onSelect: () => replaceAll('')
      },
      ...EXAMPLES.map((example) => ({
        label: example.name,
        hint: 'Replaces this graph. Undo brings it back',
        onSelect: () => replaceAll(example.text)
      }))
    ]
  }
  const saveGroups: MenuGroup[] = [
    {
      title: 'File on this device',
      items: [
        {
          label: 'Open file',
          hint: 'A markdown file (.md) with a nodeBook graph',
          onSelect: () => filePicker.current?.click()
        },
        {
          label: 'Save as file',
          hint: 'A markdown file (.md)',
          disabled: isEmpty,
          onSelect: saveFile
        }
      ]
    },
    {
      title: 'Share',
      items: [
        {
          label: 'Save as nodeBook page',
          hint: 'Makes a new page with this graph',
          disabled: isEmpty,
          onSelect: askPage
        },
        {
          label: 'Copy as code block',
          hint: 'For a markdown page in nodeBook, Discourse, Logseq or Obsidian',
          disabled: isEmpty,
          onSelect: () => void copyBlock()
        }
      ]
    },
    {
      title: 'Save a picture',
      items: [
        picture('png', 'For documents and slides. Nodes stay where you moved them'),
        picture('jpg', 'For photo apps and messages. Nodes stay where you moved them'),
        picture('svg', 'Stays sharp at any size. Nodes stay where you moved them')
      ]
    }
  ]
  const viewGroup: MenuGroup = {
    title: 'View',
    items: [
      {
        label: 'Arrange again',
        hint: 'Spread the nodes out again',
        disabled: !!running,
        onSelect: arrange
      },
      {
        label: `Show conclusions${view.inferred.length > 0 ? ` (${view.inferred.length})` : ''}`,
        hint: 'What follows from your relations',
        checked: showConclusions,
        onSelect: () => setShowConclusions(!showConclusions)
      }
    ]
  }

  const helpGroup: MenuGroup = {
    title: 'Help',
    items: [
      {
        label: 'Guide to the canvas',
        hint: 'Opens in a new tab',
        onSelect: () => void window.open(GUIDE, '_blank', 'noopener')
      },
      ...(session.state === 'guest'
        ? [
            {
              label: 'Log in or register',
              hint: 'Your graph stays here',
              onSelect: () => window.location.assign(LOGIN)
            }
          ]
        : [])
    ]
  }
  const needsWarning =
    session.state === 'guest' && !isEmpty && text !== savedText && !isWarningHidden && !running

  const properties = node ? view.attributes.filter((a) => a.source_id === node.id) : []

  return (
    <div className={`app tab-${tab}${showText ? '' : ' without-text'}`}>
      <header>
        <h1 title={page && `Opened from ${page.name}`}>{page?.name ?? 'nodeBook canvas'}</h1>
        <button
          className='primary wide'
          disabled={!!running}
          title='Add a node. You can also double-click an empty place'
          onClick={() => askNode()}
        >
          Add node
        </button>
        <button
          className='icon'
          aria-label='Undo'
          title='Undo (Ctrl+Z)'
          onClick={() => editor.current && undo(editor.current)}
        >
          <IconUndo />
        </button>
        <button
          className='icon'
          aria-label='Redo'
          title='Redo (Ctrl+Y)'
          onClick={() => editor.current && redo(editor.current)}
        >
          <IconRedo />
        </button>
        <button
          className='wide'
          title='Spread the nodes out again'
          disabled={!!running}
          onClick={arrange}
        >
          Arrange
        </button>
        <label className='wide' title='Show what follows from your relations, as dashed lines'>
          <input
            type='checkbox'
            checked={showConclusions}
            onChange={(e) => setShowConclusions(e.target.checked)}
          />{' '}
          Conclusions
          {view.inferred.length > 0 && ` (${view.inferred.length})`}
        </label>
        <label className='wide' title='Show the sentences that the graph is made of'>
          <input
            type='checkbox'
            checked={showText}
            onChange={(e) => setShowText(e.target.checked)}
          />{' '}
          Text
        </label>
        <span className='space' />
        <Menu
          className='wide'
          label='Start with'
          hint='Open an example or an empty canvas'
          groups={[startGroup]}
        >
          Start with
        </Menu>
        <Menu
          className='wide'
          label='Save and share'
          hint='Save as a page or a picture, or copy'
          groups={saveGroups}
        >
          Save and share
        </Menu>
        <a
          className='wide'
          href={GUIDE}
          target='_blank'
          rel='noopener'
          title='How the canvas works'
        >
          Guide
        </a>
        <input
          ref={filePicker}
          type='file'
          hidden
          accept='.md,.markdown,.txt,text/markdown,text/plain'
          onChange={(e) => {
            const file = e.target.files?.[0]
            // So that the same file can be chosen again
            e.target.value = ''
            if (file) void openFile(file)
          }}
        />
        <Menu
          className='narrow'
          label='More'
          hint='More'
          groups={[...saveGroups, startGroup, viewGroup, helpGroup]}
        >
          <IconMore />
        </Menu>
      </header>

      <div className='warning-place'>
        {needsWarning && (
          <div className='warning' role='alert'>
            <p>
              <strong>You are not logged in.</strong> This graph is only in this browser, and you
              may not get it back later.
            </p>
            <div className='row'>
              <a className='button primary' href={LOGIN}>
                Log in or register
              </a>
              <button onClick={saveFile}>Save as file</button>
              <button className='plain' onClick={() => setIsWarningHidden(true)}>
                Later
              </button>
            </div>
          </div>
        )}
      </div>

      <main tabIndex={-1}>
        <div className='drawing' ref={host} />
        {view.nodes.length === 0 && !form && (
          <div className='empty'>
            <p className='wide'>Double-click anywhere to write your first idea.</p>
            <p className='narrow'>Tap + to write your first idea.</p>
            <div className='row'>
              <button onClick={() => replaceAll(EXAMPLES[0].text)}>See an example</button>
              <a className='button' href={GUIDE} target='_blank' rel='noopener'>
                How it works
              </a>
            </div>
          </div>
        )}
        {thread && (
          <svg className='thread'>
            <line x1={thread.from.x} y1={thread.from.y} x2={thread.to.x} y2={thread.to.y} />
          </svg>
        )}
        {anchor && !form && !connectFrom && !running && (
          <button
            className='handle'
            style={{ left: anchor.x, top: anchor.y }}
            aria-label={`Connect ${nameOf(anchor.node)}`}
            title='Drag to another node, or to an empty place'
            {...handleEvents}
          >
            →
          </button>
        )}
        {connectFrom && (
          <div className='notice' role='status'>
            Choose the node that “{nameOf(connectFrom)}” is related to, or an empty place for a new
            one.
            <button onClick={() => setConnectFrom(undefined)}>Cancel</button>
          </div>
        )}
        {message && !connectFrom && (
          <div className='notice' role='status'>
            {message}
            <button onClick={() => setMessage(undefined)}>Close</button>
          </div>
        )}
        {form && <Form key={form.title} {...form} onCancel={() => setForm(undefined)} />}

        {model && !running && !form && !chosen && !connectFrom && (
          <button
            className='primary run'
            title='Try out the processes: see what is used up and what is made'
            onClick={startRun}
          >
            <IconRun /> Run
          </button>
        )}
        {!form && running && model && (
          <section className='card running' ref={card} aria-label='Running'>
            <p role='status'>{running.news}</p>
            <div className='row'>
              {model.processes.length === 1 && (
                <button className='primary' onClick={() => runProcess(model.processes[0])}>
                  Run
                </button>
              )}
              {model.kind !== 'amounts' && model.processes.length > 1 && (
                <button className='primary' onClick={() => change(runAll)}>
                  Run all
                </button>
              )}
              <button onClick={startRun}>Start again</button>
              <button onClick={() => setRun(undefined)}>Back to drawing</button>
            </div>
          </section>
        )}
        {!form && node && (
          <section className='card' ref={card} aria-label={node.name}>
            <h2>{node.name}</h2>
            <div className='row'>
              {
                <select
                  aria-label='Type'
                  title='A kind of thing has many examples. One particular thing has a name of its own'
                  value={TYPES.some((type) => type.value === node.role) ? node.role : 'individual'}
                  onChange={(e) =>
                    apply({
                      type: 'setNodeType',
                      node: node.id,
                      nodeType: e.target.value as StructuralType
                    })
                  }
                >
                  {TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              }
              {node.morphs.length > 1 && (
                <select
                  aria-label='State'
                  title='Show this node in another state'
                  value={stateOf(node.id) ?? ''}
                  onChange={(e) => setStates({ ...states, [node.id]: e.target.value })}
                >
                  <option value=''>usual state</option>
                  {node.morphs.slice(1).map((m) => (
                    <option key={m.morph_id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              )}
              {model?.processes.includes(node.id) && (
                <button className='primary' title='See what it uses and makes' onClick={startRun}>
                  Run
                </button>
              )}
              <button
                title='Relate this node to another one'
                onClick={() => setConnectFrom(node.id)}
              >
                Connect
              </button>
              <button
                title='Say something about this node, such as its colour'
                onClick={() => askProperty(node.id)}
              >
                Add property
              </button>
              <button
                title='The same thing at another time or place, such as a young frog'
                onClick={() => askState(node.id)}
              >
                Add state
              </button>
              {stateOf(node.id) && (
                <button className='danger' onClick={() => removeState(node.id, stateOf(node.id)!)}>
                  Delete state
                </button>
              )}
              <button
                title='Change the name everywhere. You can also double-click the node'
                onClick={() => askRenameNode(node.id)}
              >
                Rename
              </button>
              <button className='danger' title='Delete (Del)' onClick={removeChosen}>
                Delete
              </button>
            </div>
            {properties.length > 0 && (
              <ul>
                {properties.map((a, i) => (
                  <li key={a.id}>
                    <button
                      className='plain'
                      title='Change'
                      onClick={() => askProperty(node.id, i)}
                    >
                      {a.negated && 'not '}
                      {a.name}: {valueText(a)}
                    </button>
                    <button
                      className='plain danger'
                      aria-label={`Delete ${a.name}`}
                      title='Delete this property'
                      onClick={() =>
                        apply({ type: 'deleteAttribute', attribute: attributeRef(view, a) })
                      }
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
        {!form && edge && (
          <section className='card' aria-label='Relation'>
            <h2>
              {nameOf(sentenceParts(edge)[0])}{' '}
              <em>{(edge.negated ? 'not ' : '') + sentenceParts(edge)[1]}</em>{' '}
              {nameOf(sentenceParts(edge)[2])}
            </h2>
            <div className='row'>
              {stateNameOf(view, edge.source_id, edge.morph_ids[0]) && (
                <span>in the state “{stateNameOf(view, edge.source_id, edge.morph_ids[0])}”</span>
              )}
              <button
                title='You can also double-click the relation'
                onClick={() => askRenameRelation(edge.id)}
              >
                Change relation
              </button>
              <button className='danger' title='Delete (Del)' onClick={removeChosen}>
                Delete
              </button>
            </div>
          </section>
        )}
        {!form && conclusion && (
          <section className='card' aria-label='Conclusion'>
            <h2>
              {nameOf(conclusion.source_id)} <em>{readable(conclusion.name)}</em>{' '}
              {nameOf(conclusion.target_id)}
            </h2>
            <p>Nobody wrote this. It follows from:</p>
            <ul>
              {reasonsFor(view, conclusion).map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <aside>
        <CodeMirror
          key={editorKey}
          value={text}
          onChange={(value, update) => {
            isTyping.current = !update.transactions.some(
              (t) => t.isUserEvent('input.canvas') || t.isUserEvent('undo') || t.isUserEvent('redo')
            )
            setText(value)
          }}
          onCreateEditor={(created) => {
            editor.current = created
            created.dispatch({
              effects: setMarks.of({
                chosen: [],
                unread: getUnreadLines(created.state.doc.toString())
              })
            })
          }}
          extensions={extensions}
          theme='light'
          height='100%'
          placeholder='Everything on the canvas is written here as sentences. You can write here too.'
          basicSetup={{ foldGutter: false, autocompletion: false }}
        />
        {unread.length > 0 && (
          <p className='unread'>
            nodeBook doesn’t understand {unread.length === 1 ? 'line' : 'lines'}{' '}
            {unread.map((l) => l + 1).join(', ')}. The text is kept, but it isn’t in the graph.
          </p>
        )}
      </aside>
      <nav className='narrow' aria-label='View'>
        <button aria-pressed={tab === 'graph'} onClick={() => setTab('graph')}>
          Graph
        </button>
        <button
          className='primary add'
          aria-label='Add node'
          title='Add a node'
          onClick={() => {
            setTab('graph')
            setRun(undefined)
            askNode()
          }}
        >
          <IconPlus />
        </button>
        <button aria-pressed={tab === 'text'} onClick={() => setTab('text')}>
          Text{unread.length > 0 && ' (!)'}
        </button>
      </nav>
    </div>
  )
}
