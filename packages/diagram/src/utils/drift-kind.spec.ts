import { describe, expect, it } from 'vitest'
import { driftKind, driftReasonKind } from './drift-kind'

describe('driftReasonKind', () => {
  it('tells what only one layout has from what both have changed', () => {
    expect(driftReasonKind('added')).toBe('added')
    expect(driftReasonKind('removed')).toBe('removed')
    expect(driftReasonKind('label-changed')).toBe('changed')
    expect(driftReasonKind('became-compound')).toBe('changed')
    expect(driftReasonKind('direction-changed')).toBe('changed')
  })

  it('takes a label that a relationship got or lost as added or removed', () => {
    expect(driftReasonKind('label-added')).toBe('added')
    expect(driftReasonKind('label-removed')).toBe('removed')
  })
})

describe('driftKind', () => {
  it('is removed or added when a layout does not have the thing at all', () => {
    expect(driftKind(['removed'])).toBe('removed')
    expect(driftKind(['added'])).toBe('added')
    expect(driftKind(['label-changed', 'removed'])).toBe('removed')
  })

  it('is changed for what both layouts have, whatever its reasons', () => {
    expect(driftKind(['label-changed', 'shape-changed'])).toBe('changed')
    // the relationship is in both layouts: only its label is new
    expect(driftKind(['label-added'])).toBe('changed')
    expect(driftKind(['label-removed', 'direction-changed'])).toBe('changed')
  })
})
