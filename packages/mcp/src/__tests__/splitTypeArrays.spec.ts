import { describe, expect, it } from 'vitest'
import { splitTypeArrays } from '../utils'

describe('splitTypeArrays', () => {
  it('splits a nullable type array into anyOf and keeps sibling keywords', () => {
    expect(splitTypeArrays({ type: ['string', 'null'], description: 'd' })).toEqual({
      description: 'd',
      anyOf: [{ type: 'string' }, { type: 'null' }],
    })
  })

  it('rewrites a property named type and leaves required intact', () => {
    expect(
      splitTypeArrays({
        type: 'object',
        properties: { type: { type: ['string', 'null'] } },
        required: ['type'],
      }),
    ).toEqual({
      type: 'object',
      properties: { type: { anyOf: [{ type: 'string' }, { type: 'null' }] } },
      required: ['type'],
    })
  })

  it('keeps the original anyOf intersection under allOf', () => {
    expect(splitTypeArrays({ type: ['string', 'null'], anyOf: [{ minLength: 1 }] })).toEqual({
      allOf: [
        { anyOf: [{ type: 'string' }, { type: 'null' }] },
        { anyOf: [{ minLength: 1 }] },
      ],
    })
  })

  it('copies enum values without rewriting them', () => {
    const node = { enum: [{ type: ['a', 'b'] }, null] }
    expect(splitTypeArrays(node)).toEqual(node)
  })

  it('copies dependentRequired lists, even for a property named type', () => {
    const node = { type: 'object', dependentRequired: { type: ['a', 'b'] } }
    expect(splitTypeArrays(node)).toEqual(node)
  })

  it('copies dependencies lists and converts dependency schemas', () => {
    expect(splitTypeArrays({
      dependencies: {
        type: ['a', 'b'],
        c: { properties: { d: { type: ['string', 'null'] } } },
      },
    })).toEqual({
      dependencies: {
        type: ['a', 'b'],
        c: { properties: { d: { anyOf: [{ type: 'string' }, { type: 'null' }] } } },
      },
    })
  })

  it('splits the items of an array schema', () => {
    expect(splitTypeArrays({ type: 'array', items: { type: ['number', 'null'] } })).toEqual({
      type: 'array',
      items: { anyOf: [{ type: 'number' }, { type: 'null' }] },
    })
  })

  it('leaves an empty type array unchanged', () => {
    expect(splitTypeArrays({ type: [] })).toEqual({ type: [] })
  })

  it('converts the schemas of properties named like data keywords', () => {
    expect(
      splitTypeArrays({
        type: 'object',
        properties: { default: { type: ['string', 'null'] }, enum: { type: ['number', 'null'] } },
      }),
    ).toEqual({
      type: 'object',
      properties: {
        default: { anyOf: [{ type: 'string' }, { type: 'null' }] },
        enum: { anyOf: [{ type: 'number' }, { type: 'null' }] },
      },
    })
  })
})
