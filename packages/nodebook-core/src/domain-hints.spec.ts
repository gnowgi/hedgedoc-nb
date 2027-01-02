/*
 * SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import {
  getDomainHints,
  getMergedSchemasWith,
  getOperationsFromCnl,
  parseSchemaBlock
} from '@nodebook/core'

const VOCABULARY = `
nodeType: Physical Thing, It takes up space
nodeType: Person, A human being, parent: Physical Thing
nodeType: Shape, A figure in geometry
relationType: taller than, Higher, domain: Person, range: Person
attributeType: height, float, How high, unit: cm, domain: Physical Thing
attributeType: age, integer, How old, domain: Person|Tree
`
function hints(cnl: string, vocabulary = VOCABULARY): string[] {
  const parsed = parseSchemaBlock(vocabulary)
  expect(parsed.errors).toEqual([])
  return getDomainHints(getOperationsFromCnl(cnl), getMergedSchemasWith(parsed.schemas)).map(
    (h) => h.message
  )
}

describe('getDomainHints', () => {
  it('says when an attribute does not fit', () => {
    expect(hints('# Triangle [Shape]\nage: 9;')).toEqual([
      '"age" doesn\'t fit "Triangle": "age" is for Person or Tree.'
    ])
  })

  it('follows kinds upwards, in the graph and in the vocabulary', () => {
    expect(hints('# Ravi (Person)\nheight: 150;\nage: 9;')).toEqual([])
    expect(hints('# Ravi\n<instance_of> Boy;\nage: 9;\n# Boy [class]\n<is_a> Person;')).toEqual([])
    expect(hints('# Person [class]\nheight: 150;')).toEqual([])
    expect(hints('# **tall** Person [class]\nheight: 190;')).toEqual([])
    expect(hints('# Mango [class]\n<is_a> Trees;\nage: 9;')).toEqual([])
  })

  it('asks when it does not know what the thing is', () => {
    expect(hints('# Ravi\nheight: 150;')).toEqual([
      'What is "Ravi"? "height" is for Physical Thing. You can write, for example: # Ravi (Physical Thing)'
    ])
    expect(hints('# Ravi (Boy)\nheight: 150;')[0]).toMatch(/^What is "Ravi"\?/)
  })

  it('asks one question for each thing, about the narrowest kind', () => {
    expect(hints('# Ravi\nheight: 150;\n<taller than> Meena;\n# Meena (Person)')).toEqual([
      'What is "Ravi"? "height" is for Physical Thing, "taller than" starts from Person. You can write, for example: # Ravi (Person)'
    ])
  })

  it('asks when the thing could still be of the right kind', () => {
    expect(hints('# It (Physical Thing)\nage: 9;')[0]).toMatch(/^What is "It"\?/)
  })

  it('checks both ends of a relation', () => {
    expect(
      hints('# Ravi (Person)\n<taller than> Square;\n# Square [Shape]\n<taller than> Ravi;')
    ).toEqual([
      '"taller than" can\'t point to "Square": "taller than" points to Person.',
      '"taller than" can\'t start from "Square": "taller than" starts from Person.'
    ])
  })

  it('leaves negated sentences alone', () => {
    expect(hints('# Triangle [Shape]\n!age: 9;\n!<taller than> Square;')).toEqual([])
  })

  it('does not check the built-in vocabulary', () => {
    expect(
      hints(
        '# Triangle [Shape]\nmass: 9;\ntemperature: 20;\n<is_a> Square;',
        'nodeType: Shape, A figure'
      )
    ).toEqual([])
  })

  it('understands names in other scripts', () => {
    const vocabulary =
      'nodeType: प्राणी, जीव\nnodeType: आकृति, चित्र\nattributeType: आयु, integer, कितने साल, domain: प्राणी'
    expect(hints('# मछली (प्राणी)\nआयु: 3;', vocabulary)).toEqual([])
    expect(hints('# त्रिभुज [आकृति]\nआयु: 3;', vocabulary)).toEqual([
      '"आयु" doesn\'t fit "त्रिभुज": "आयु" is for प्राणी.'
    ])
  })
})
