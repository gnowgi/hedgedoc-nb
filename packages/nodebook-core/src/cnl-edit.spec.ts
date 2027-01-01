/*
 * SPDX-FileCopyrightText: 2026 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  editCnl,
  getLinesOfNode,
  getOperationsFromCnl,
  getUnreadLines,
  operationsToGraph
} from '@nodebook/core'
import type { CnlEdit, CnlEditOptions } from '@nodebook/core'

const edit = (text: string, change: CnlEdit, options?: CnlEditOptions): string => {
  const result = editCnl(text, change, options)
  if (!result.ok) return result.reason
  expect(
    text.slice(0, result.change.from) + result.change.insert + text.slice(result.change.to)
  ).toBe(result.text)
  return result.text
}
const graphOf = (text: string) => operationsToGraph(getOperationsFromCnl(text))

/** Number of lines that aren't in the longest common subsequence of both texts */
const countLostLines = (before: string[], after: string[]): number => {
  let row = Array.from({ length: after.length + 1 }, () => 0)
  for (const line of before) {
    const next = [0]
    after.forEach((other, i) =>
      next.push(line === other ? row[i] + 1 : Math.max(row[i + 1], next[i]))
    )
    row = next
  }
  return before.length - row[after.length]
}

const whale = '# Whale [class]\n<is_a> Mammal;\ncolour: grey;\n\n# Mammal [class]\n<is_a> Animal;\n'
const map = '# Water <has>\n- Sources\n  - Rain\n- Kinds\n'
const frog = '# Frog [class]\nlegs: 4;\n\n## tadpole\nlegs: 0;\n\n# Land [class]\n'

describe('adding', () => {
  it('adds a node to an empty block and at the end', () => {
    expect(edit('', { type: 'addNode', name: 'Whale' })).toBe('# Whale [class]')
    expect(edit(whale, { type: 'addNode', name: 'गाय' })).toBe(whale + '\n# गाय [class]\n')
  })
  it('refuses names that are taken or have a meaning in CNL', () => {
    expect(edit(whale, { type: 'addNode', name: 'whales' })).toBe('exists')
    for (const name of [
      '',
      ' ',
      'a;b',
      'a\nb',
      'A [B]',
      'A (B)',
      '*all* A',
      '**big** A',
      'A <has>',
      '6 CO2',
      '...'
    ]) {
      expect([name, edit(whale, { type: 'addNode', name })]).toEqual([name, 'invalid-name'])
    }
  })
  it('adds relations below the facts of the node', () =>
    expect(
      edit(whale, { type: 'addRelation', source: 'whale', name: 'lives in', targetName: 'Ocean' })
    ).toBe(whale.replace('grey;\n', 'grey;\n<lives in> Ocean;\n')))
  it('gives a node that is only a target a heading', () =>
    expect(edit(whale, { type: 'addAttribute', node: 'animal', name: 'alive', value: 'yes' })).toBe(
      whale + '\n# Animal [class]\nalive: yes;\n'
    ))
  it('refuses relations without a name, duplicates and query words', () => {
    const add = (name: string, targetName = 'Mammal') =>
      edit(whale, { type: 'addRelation', source: 'whale', name, targetName })
    expect(add('')).toBe('invalid-name')
    expect(add('a> b')).toBe('invalid-name')
    expect(add('is_a')).toBe('exists')
    expect(add('how')).toBe('invalid-name')
  })
  it('accepts units in values', () =>
    expect(
      edit(whale, { type: 'addAttribute', node: 'whale', name: 'length', value: '25 *m*' })
    ).toContain('grey;\nlength: 25 *m*;\n'))
  it('adds to the morph that is shown', () =>
    expect(
      edit(frog, {
        type: 'addRelation',
        source: 'frog',
        morph: 'tadpole',
        name: 'lives in',
        targetName: 'Water'
      })
    ).toBe(frog.replace('legs: 0;', 'legs: 0;\n<lives in> Water;')))
  it('adds branches to mind maps', () => {
    expect(
      edit(map, { type: 'addRelation', source: 'source', name: 'has', targetName: 'River' })
    ).toBe(map.replace('  - Rain\n', '  - Rain\n  - River\n'))
    expect(
      edit(map, { type: 'addRelation', source: 'kind', name: 'has', targetName: 'Farming' })
    ).toContain('- Kinds\n  - Farming\n')
    expect(
      edit(map, { type: 'addRelation', source: 'water', name: 'has', targetName: 'Forms' })
    ).toContain('- Kinds\n- Forms\n')
  })
  it('adds other relations of mind-map nodes below the list', () =>
    expect(
      edit(map, { type: 'addRelation', source: 'rain', name: 'fills', targetName: 'River' })
    ).toBe(map + '\n# Rain [class]\n<fills> River;\n'))
})

describe('renaming', () => {
  it('changes every mention', () =>
    expect(
      edit('# Whale [Mammals]\n# Bat\n<is_a> mammal;\nwho <is_a> Mammal;\n# Life <has>\n- Mammal', {
        type: 'renameNode',
        node: 'mammal',
        name: 'Beast'
      })
    ).toBe('# Whale [Beast]\n# Bat\n<is_a> Beast;\nwho <is_a> Beast;\n# Life <has>\n- Beast'))
  it('asks before merging two nodes', () => {
    const rename = { type: 'renameNode', node: 'whale', name: 'Mammal' } as const
    expect(edit(whale, rename)).toBe('exists')
    expect(
      edit('# A\n<eats> C;\n# B\n<eats> D;', {
        type: 'renameNode',
        node: 'a',
        name: 'B',
        merge: true
      })
    ).toBe('# B\n<eats> C;\n# B\n<eats> D;')
  })
  it('changes the spelling only', () =>
    expect(edit(whale, { type: 'renameNode', node: 'whale', name: 'WHALES' })).toBe(
      whale.replace('Whale', 'WHALES')
    ))
  it('renames relations', () => {
    const relation = { source: 'whale', name: 'is_a', target: 'mammal' }
    expect(edit(whale, { type: 'renameRelation', relation, name: 'is like' })).toBe(
      whale.replace('<is_a> Mammal', '<is like> Mammal')
    )
    expect(edit('# Whale [Mammal]', { type: 'renameRelation', relation, name: 'is like' })).toBe(
      '# Whale [class]\n<is like> Mammal;'
    )
  })
  it('keeps negation, abbreviation and comments of attributes', () =>
    expect(
      edit('# A\n  !has mass {m} : 5 *kg*; about', {
        type: 'updateAttribute',
        attribute: { node: 'a', name: 'mass', value: '5', negated: true },
        name: 'weight',
        value: '6 *kg*'
      })
    ).toBe('# A\n  !has weight {m} : 6 *kg*; about'))
})

describe('types', () => {
  it('changes the type and keeps classes', () => {
    expect(edit('# Rex [Dog]', { type: 'setNodeType', node: 'rex', nodeType: 'individual' })).toBe(
      '# Rex [individual, Dog]'
    )
    expect(edit('# Rex', { type: 'setNodeType', node: 'rex', nodeType: 'class' })).toBe(
      '# Rex [class]'
    )
  })
  it('introduces a node before an earlier mention that decides the type', () =>
    expect(
      edit('currency: INR;\n# A\n<knows> Ravi;', {
        type: 'setNodeType',
        node: 'ravi',
        nodeType: 'individual'
      })
    ).toBe('currency: INR;\n# Ravi [individual]\n\n# A\n<knows> Ravi;'))
})

describe('deleting', () => {
  it('keeps nodes that were only mentioned in the deleted line', () =>
    expect(
      edit(whale, {
        type: 'deleteRelation',
        relation: { source: 'mammal', name: 'is_a', target: 'animal' }
      })
    ).toBe(
      '# Whale [class]\n<is_a> Mammal;\ncolour: grey;\n\n# Mammal [class]\n\n# Animal [class]\n'
    ))
  it('deletes a node with its facts and the relations to it, but not queries or unread lines', () =>
    expect(
      edit('# A\n<eats> B;\n\n# B\nsize: 3;\nnote to self\n\nwho <eats> B;\n', {
        type: 'deleteNode',
        node: 'b'
      })
    ).toBe('# A\n\nnote to self\n\nwho <eats> B;\n'))
  it('removes the class from the heading', () =>
    expect(edit('# Rex (Dog, Pet)', { type: 'deleteNode', node: 'dog' })).toBe('# Rex (Pet)'))
  it('deletes attributes of the right morph', () =>
    expect(
      edit(frog, {
        type: 'deleteAttribute',
        attribute: { node: 'frog', name: 'legs', value: '0', morph: 'tadpole' }
      })
    ).toBe(frog.replace('legs: 0;\n', '')))
  it('asks before converting a mind map', () => {
    const change = { type: 'deleteNode', node: 'source' } as const
    expect(edit(map, { type: 'deleteNode', node: 'rain' })).toBe(map.replace('  - Rain\n', ''))
    expect(edit(map, change)).toBe('mind-map')
    expect(edit(map, change, { convertMindMaps: true })).toBe(
      '# Water\n<has> Kinds;\n\n# Rain [class]\n'
    )
  })
  it('renames one relation of a mind map after converting it', () =>
    expect(
      edit(
        map,
        {
          type: 'renameRelation',
          relation: { source: 'water', name: 'has', target: 'kind' },
          name: 'serves'
        },
        { convertMindMaps: true }
      )
    ).toBe('# Water\n<has> Sources;\n<serves> Kinds;\n\n# Sources [class]\n<has> Rain;\n'))
})

describe('states', () => {
  it('adds a state below everything else that is said about the node', () => {
    expect(edit(frog, { type: 'addMorph', node: 'frog', name: 'egg' })).toBe(
      frog.replace('legs: 0;\n', 'legs: 0;\n\n## egg\n')
    )
    expect(edit('# A', { type: 'addMorph', node: 'a', name: 'hot' })).toBe('# A\n\n## hot')
    expect(edit(whale, { type: 'addMorph', node: 'animal', name: 'young' })).toBe(
      whale + '\n# Animal [class]\n\n## young\n'
    )
  })
  it('refuses empty and existing states', () => {
    expect(edit(frog, { type: 'addMorph', node: 'frog', name: ' ' })).toBe('invalid-name')
    expect(edit(frog, { type: 'addMorph', node: 'frog', name: '# x' })).toBe('invalid-name')
    expect(edit(frog, { type: 'addMorph', node: 'frog', name: 'tadpole' })).toBe('exists')
  })
  it('puts facts into a new state', () => {
    const added = edit(frog, { type: 'addMorph', node: 'frog', name: 'egg' })
    expect(
      edit(added, {
        type: 'addRelation',
        source: 'frog',
        morph: 'egg',
        name: 'lies in',
        targetName: 'Water'
      })
    ).toContain('## egg\n<lies in> Water;\n')
  })
  it('deletes a state and keeps the nodes that it mentions', () =>
    expect(
      edit('# Frog\nlegs: 4;\n\n## tadpole\n<lives in> Water;\nlegs: 0;\n\n# Land\n', {
        type: 'deleteMorph',
        node: 'frog',
        name: 'tadpole'
      })
    ).toBe('# Frog\nlegs: 4;\n\n# Land\n\n# Water [class]\n'))
})

describe('processes', () => {
  const burning = '# Burning [Transition]\n<input> Wood;\n'
  it('adds amounts', () =>
    expect(
      edit(burning, {
        type: 'addRelation',
        source: 'burning',
        name: 'output',
        targetName: 'CO2',
        weight: 6
      })
    ).toBe(burning + '<output> 6 CO2;\n'))
  it('turns an input into an output and keeps the amount', () =>
    expect(
      edit('# Burning [Transition]\n<input> 2 Wood;', {
        type: 'renameRelation',
        relation: { source: 'burning', name: 'has prior_state', target: 'wood' },
        name: 'output'
      })
    ).toBe('# Burning [Transition]\n<output> 2 Wood;'))
  it('refuses impossible amounts', () =>
    expect(
      edit(burning, {
        type: 'addRelation',
        source: 'burning',
        name: 'output',
        targetName: 'Ash',
        weight: 0
      })
    ).toBe('invalid-name'))
})

describe('text', () => {
  it('keeps Windows line ends', () =>
    expect(edit('# A\r\n<eats> B;\r\n', { type: 'addNode', name: 'C' })).toBe(
      '# A\r\n<eats> B;\r\n\r\n# C [class]\r\n'
    ))
  it('reports changed lines', () => {
    const result = editCnl(whale, {
      type: 'addRelation',
      source: 'whale',
      name: 'eats',
      targetName: 'Krill'
    })
    expect(result.ok && result.lines).toEqual({ from: 3, to: 4 })
  })
  it('finds the lines of a node and unread lines', () => {
    expect(getLinesOfNode(whale, 'mammal')).toEqual({ own: [4, 5], mentions: [1] })
    expect(getUnreadLines('hello\n# A\n<eats> B;\nwhat is this\nwho <eats> B;')).toEqual([0, 3])
  })
})

describe('every edit on every seed note', () => {
  const folder = join(__dirname, '../../../docker/seed-content')
  const blocks = readdirSync(folder)
    .filter((file) => file.endsWith('.md'))
    .flatMap((file) =>
      [
        ...readFileSync(join(folder, file), 'utf8').matchAll(
          /^```nodeBook[ \t]*\n([\s\S]*?)^```/gim
        )
      ].map((match, i) => [`${file} #${i + 1}`, match[1]] as const)
    )
  const counts = new Map<string, number>()
  const count = (type: string, text: string, change: CnlEdit): void => {
    const result = editCnl(text, change, { convertMindMaps: true })
    const key = `${type} ${result.ok ? 'ok' : result.reason}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
    if (!result.ok) return
    if (result.text === text || change.type === 'renameNode') return
    // Untouched lines stay, in the same order. A converted mind map is the only exception.
    if (!/^\s*#.*<[^>]+>\s*$/m.test(text)) {
      const changed = countLostLines(text.split('\n'), result.text.split('\n'))
      const limit = change.type === 'deleteNode' || change.type === 'deleteMorph' ? Infinity : 2
      expect(changed).toBeLessThanOrEqual(limit)
    }
  }

  it('is exact or refused', () => {
    expect(blocks.length).toBeGreaterThan(100)
    for (const [, text] of blocks) {
      const graph = graphOf(text)
      const morphOf = (node: string, id: string) => {
        const morphs = graph.nodes.find((n) => n.id === node)?.morphs ?? []
        const index = morphs.findIndex((m) => m.morph_id === id)
        return index > 0 ? morphs[index].name : undefined
      }
      count('addNode', text, { type: 'addNode', name: 'Completely new thing' })
      for (const node of graph.nodes) {
        count('renameNode', text, {
          type: 'renameNode',
          node: node.id,
          name: 'Completely new thing'
        })
        count('addRelation', text, {
          type: 'addRelation',
          source: node.id,
          name: 'is next to',
          targetName: 'Completely new thing'
        })
        count('addAttribute', text, {
          type: 'addAttribute',
          node: node.id,
          name: 'new property',
          value: '5 *m*'
        })
        count('setNodeType', text, {
          type: 'setNodeType',
          node: node.id,
          nodeType: node.role === 'class' ? 'individual' : 'class'
        })
        count('addMorph', text, { type: 'addMorph', node: node.id, name: 'completely new state' })
        for (const morph of node.morphs.slice(1))
          count('deleteMorph', text, { type: 'deleteMorph', node: node.id, name: morph.name })
        count('deleteNode', text, { type: 'deleteNode', node: node.id })
      }
      for (const e of graph.edges) {
        const relation = {
          source: e.source_id,
          name: e.name,
          target: e.target_id,
          negated: e.negated,
          morph: morphOf(e.source_id, e.morph_ids[0])
        }
        count('renameRelation', text, { type: 'renameRelation', relation, name: 'is next to' })
        count('deleteRelation', text, { type: 'deleteRelation', relation })
      }
      for (const a of graph.attributes) {
        const attribute = {
          node: a.source_id,
          name: a.name,
          value: a.value,
          negated: a.negated,
          morph: morphOf(a.source_id, a.morph_ids[0])
        }
        count('updateAttribute', text, {
          type: 'updateAttribute',
          attribute,
          name: a.name,
          value: 'new value'
        })
        count('deleteAttribute', text, { type: 'deleteAttribute', attribute })
      }
    }
    // Names with an adjective ("**wild** Dog") can't be renamed yet. Everything else has to work.
    expect([...counts.keys()].filter((key) => !key.endsWith(' ok'))).toEqual(['renameNode unsafe'])
  }, 60000)
})
