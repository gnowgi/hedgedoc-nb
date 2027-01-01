/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { isolateHistory, redo, undo } from '@codemirror/commands'
import { EditorView } from '@codemirror/view'
import type { CnlEdit, CnlEditFailure, CnlEditOptions, StructuralType } from '@nodebook/core'
import { editCnl, getLinesOfNode, getMergedSchemas, getUnreadLines } from '@nodebook/core'
import { buildNodeBookInBlockCompletions, cnlLanguageDescription } from '@nodebook/react'
import { autocompletion } from '@codemirror/autocomplete'
import CodeMirror from '@uiw/react-codemirror'
import type { Core, NodeSingular } from 'cytoscape'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EXAMPLES } from './examples'
import { Form } from './form'
import type { FormField } from './form'
import { createGraph, savePicture, showView } from './graph'
import type { Point } from './layout'
import { lineMarks, setMarks } from './line-marks'
import {
  attributeRef,
  buildView,
  readable,
  reasonsFor,
  relationRef,
  stateNameOf,
  valueText
} from './view'

const STORAGE_KEY = 'nodebook-canvas-prototype'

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

const extensions = [
  cnlLanguageDescription.support!,
  autocompletion({ override: buildNodeBookInBlockCompletions(), activateOnTyping: true }),
  EditorView.lineWrapping,
  lineMarks
]

const loadText = (): string => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export const CanvasApp: React.FC = () => {
  const [text, setText] = useState(loadText)
  const [states, setStates] = useState<Record<string, string>>({})
  const [chosen, setChosen] = useState<string>()
  const [form, setForm] = useState<OpenForm>()
  const [message, setMessage] = useState<string>()
  const [showConclusions, setShowConclusions] = useState(false)
  const [showText, setShowText] = useState(true)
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

  const apply = (edit: CnlEdit, options?: CnlEditOptions, place?: Point): void => {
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
        edit.type === 'renameRelation'
      ) {
        setChosen(undefined)
      }
      return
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
          options: [
            { value: 'class', label: 'a kind of thing (whale)' },
            { value: 'individual', label: 'one particular thing (Asha)' }
          ]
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

  const askRelation = (source: string, target: string | undefined, place?: Point, at?: Point) =>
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
    if (own.length + mentions.length <= 1) return remove()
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
      if (connectFrom) return
      if (id === undefined) askNode(place, at)
      else if (id.startsWith('n:')) askRenameNode(id.slice(2), at)
      else if (id.startsWith('e:')) askRenameRelation(id.slice(2), at)
    }
  }
  const chosenRef = useRef(chosen)
  chosenRef.current = chosen

  const placeHandle = useCallback(() => {
    const cy = cyRef.current
    if (!cy || dragging.current) return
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
        e.target === cy ? undefined : e.target.id(),
        { ...e.position },
        { ...e.renderedPosition }
      )
    )
    cy.on('dbltap', (e) =>
      handlers.current.doubleTap?.(
        e.target === cy ? undefined : e.target.id(),
        { ...e.position },
        { ...e.renderedPosition }
      )
    )
    cy.on('mouseover', 'node', (e) => {
      clearTimeout(leaving)
      hovered.current = e.target.id()
      placeHandle()
    })
    cy.on('mouseout', 'node', () => {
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

  useEffect(() => {
    const cy = cyRef.current
    cy?.elements().removeClass('chosen')
    if (chosen) cy?.getElementById(chosen).addClass('chosen')
    placeHandle()
  }, [chosen, view, showConclusions, placeHandle])

  const unread = useMemo(() => getUnreadLines(text), [text])
  useEffect(() => {
    const own = node ? getLinesOfNode(text, node.id) : undefined
    const lines = text.split('\n')
    // A chosen link is shown by the lines of its source that mention its target
    const ofEdge = edge
      ? getLinesOfNode(text, edge.target_id).mentions.filter((l) =>
          getLinesOfNode(text, edge.source_id).own.includes(l)
        )
      : []
    const exact = ofEdge.filter((l) => lines[l].includes(`<${edge?.name}>`))
    const marked = own ? [...own.own, ...own.mentions] : exact.length > 0 ? exact : ofEdge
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
    } catch {
      setMessage('This browser doesn’t allow saving. Copy the text before you close the page.')
    }
  }, [text])

  /* ----- dragging a new link out of the handle ----- */

  const pointIn = (e: React.PointerEvent): Point => {
    const box = host.current!.getBoundingClientRect()
    return { x: e.clientX - box.x, y: e.clientY - box.y }
  }
  const nodeAt = (p: Point): string | undefined =>
    cyRef.current
      ?.nodes()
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

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (
      e.target instanceof HTMLElement &&
      e.target.closest('input, select, .cm-editor, dialog, form')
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

  const replaceAll = (next: string) => {
    setChosen(undefined)
    setForm(undefined)
    setStates({})
    replaceText({ from: 0, to: editor.current?.state.doc.length ?? 0, insert: next })
  }

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText('```nodeBook\n' + text.replace(/\n*$/, '\n') + '```\n')
      setMessage('Copied. Paste it into a note on nodeBook.')
    } catch {
      setMessage('The browser didn’t allow copying. Select the text and copy it from there.')
    }
  }

  const properties = node ? view.attributes.filter((a) => a.source_id === node.id) : []

  return (
    <div className={'app' + (showText ? '' : ' without-text')} onKeyDown={onKeyDown}>
      <header>
        <h1>nodeBook canvas</h1>
        <button className='primary' onClick={() => askNode()}>
          Add node
        </button>
        <button onClick={() => editor.current && undo(editor.current)}>Undo</button>
        <button onClick={() => editor.current && redo(editor.current)}>Redo</button>
        <button
          title='Spread the nodes out again'
          onClick={() =>
            cyRef.current &&
            void showView(cyRef.current, view, { conclusions: showConclusions, force: true })
          }>
          Arrange
        </button>
        <label>
          <input
            type='checkbox'
            checked={showConclusions}
            onChange={(e) => setShowConclusions(e.target.checked)}
          />{' '}
          Conclusions
          {view.inferred.length > 0 && ` (${view.inferred.length})`}
        </label>
        <label>
          <input
            type='checkbox'
            checked={showText}
            onChange={(e) => setShowText(e.target.checked)}
          />{' '}
          Text
        </label>
        <span className='space' />
        <select
          aria-label='Open an example'
          value=''
          onChange={(e) =>
            replaceAll(e.target.value === 'empty' ? '' : EXAMPLES[Number(e.target.value)].text)
          }>
          <option value='' disabled>
            Start with …
          </option>
          <option value='empty'>An empty canvas</option>
          {EXAMPLES.map((example, i) => (
            <option key={example.name} value={i}>
              {example.name}
            </option>
          ))}
        </select>
        <select
          aria-label='Save a picture'
          value=''
          disabled={view.nodes.length === 0}
          onChange={(e) =>
            cyRef.current &&
            void savePicture(cyRef.current, e.target.value as 'png' | 'jpg' | 'svg')
          }>
          <option value='' disabled>
            Save picture …
          </option>
          <option value='png'>PNG</option>
          <option value='jpg'>JPG</option>
          <option value='svg'>SVG</option>
        </select>
        <button onClick={() => void copyText()}>Copy text</button>
      </header>

      <main tabIndex={-1}>
        <div className='drawing' ref={host} />
        {view.nodes.length === 0 && !form && (
          <div className='empty'>
            <p>Double-click anywhere to write your first idea.</p>
          </div>
        )}
        {thread && (
          <svg className='thread'>
            <line x1={thread.from.x} y1={thread.from.y} x2={thread.to.x} y2={thread.to.y} />
          </svg>
        )}
        {anchor && !form && !connectFrom && (
          <button
            className='handle'
            style={{ left: anchor.x, top: anchor.y }}
            aria-label={`Connect ${nameOf(anchor.node)}`}
            title='Drag to another node, or to an empty place'
            {...handleEvents}>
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

        {!form && node && (
          <section className='card' aria-label={node.name}>
            <h2>{node.name}</h2>
            <div className='row'>
              {node.role !== 'Transition' && (
                <select
                  aria-label='Type'
                  value={node.role === 'class' ? 'class' : 'individual'}
                  onChange={(e) =>
                    apply({
                      type: 'setNodeType',
                      node: node.id,
                      nodeType: e.target.value as StructuralType
                    })
                  }>
                  <option value='class'>a kind of thing</option>
                  <option value='individual'>one particular thing</option>
                </select>
              )}
              {node.morphs.length > 1 && (
                <select
                  aria-label='State'
                  value={stateOf(node.id) ?? ''}
                  onChange={(e) => setStates({ ...states, [node.id]: e.target.value })}>
                  <option value=''>usual state</option>
                  {node.morphs.slice(1).map((m) => (
                    <option key={m.morph_id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              )}
              <button onClick={() => setConnectFrom(node.id)}>Connect</button>
              <button onClick={() => askProperty(node.id)}>Add property</button>
              <button onClick={() => askRenameNode(node.id)}>Rename</button>
              <button className='danger' onClick={removeChosen}>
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
                      onClick={() => askProperty(node.id, i)}>
                      {a.negated && 'not '}
                      {a.name}: {valueText(a)}
                    </button>
                    <button
                      className='plain danger'
                      aria-label={`Delete ${a.name}`}
                      onClick={() =>
                        apply({ type: 'deleteAttribute', attribute: attributeRef(view, a) })
                      }>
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
              {nameOf(edge.source_id)} <em>{(edge.negated ? 'not ' : '') + readable(edge.name)}</em>{' '}
              {nameOf(edge.target_id)}
            </h2>
            <div className='row'>
              {stateNameOf(view, edge.source_id, edge.morph_ids[0]) && (
                <span>in the state “{stateNameOf(view, edge.source_id, edge.morph_ids[0])}”</span>
              )}
              <button onClick={() => askRenameRelation(edge.id)}>Change relation</button>
              <button className='danger' onClick={removeChosen}>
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
    </div>
  )
}
