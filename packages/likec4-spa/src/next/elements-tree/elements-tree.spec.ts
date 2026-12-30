import type { Fqn } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { type TreeKey, type TreeMove, expandTo, moveInTree, setExpanded, treeRows } from './elements-tree'

type El = { id: Fqn; children(): El[] }

const el = (id: string, ...children: El[]): El => ({ id: id as Fqn, children: () => children })

/**
 * cloud
 *   cloud.ui
 *   cloud.next
 *     cloud.next.backend
 * amazon
 */
const roots = [
  el('cloud', el('cloud.ui'), el('cloud.next', el('cloud.next.backend'))),
  el('amazon'),
]

const set = (...ids: string[]) => new Set(ids as Fqn[])
const shown = (expanded: ReadonlySet<Fqn>) => treeRows(roots, expanded).map(r => `${r.level} ${r.element.id}`)

describe('treeRows', () => {
  it('shows the roots, and the nested elements of the expanded ones', () => {
    expect(shown(set())).toEqual(['1 cloud', '1 amazon'])
    expect(shown(set('cloud'))).toEqual(['1 cloud', '2 cloud.ui', '2 cloud.next', '1 amazon'])
    expect(shown(set('cloud', 'cloud.next'))).toEqual([
      '1 cloud',
      '2 cloud.ui',
      '2 cloud.next',
      '3 cloud.next.backend',
      '1 amazon',
    ])
  })

  it('does not show what is expanded inside a collapsed element', () => {
    expect(shown(set('cloud.next'))).toEqual(['1 cloud', '1 amazon'])
  })

  it('tells which rows have nested elements, and which show them', () => {
    const rows = treeRows(roots, set('cloud', 'amazon'))
    expect(rows.map(r => [r.element.id, r.hasChildren, r.expanded])).toEqual([
      ['cloud', true, true],
      ['cloud.ui', false, false],
      ['cloud.next', true, false],
      // nothing to expand
      ['amazon', false, false],
    ])
  })

  it('tells the place of a row among the elements nested with it', () => {
    const rows = treeRows(roots, set('cloud', 'cloud.next'))
    expect(rows.map(r => `${r.element.id} ${r.posInSet}/${r.setSize}`)).toEqual([
      'cloud 1/2',
      'cloud.ui 1/2',
      'cloud.next 2/2',
      'cloud.next.backend 1/1',
      'amazon 2/2',
    ])
  })
})

describe('expanded', () => {
  it('expands the ancestors of an element, not the element', () => {
    expect(expandTo(set(), 'cloud.next.backend' as Fqn)).toEqual(set('cloud', 'cloud.next'))
  })

  it('is the same set when nothing changes', () => {
    const expanded = set('cloud', 'cloud.next')
    expect(expandTo(expanded, 'cloud.next.backend' as Fqn)).toBe(expanded)
    expect(expandTo(expanded, 'amazon' as Fqn)).toBe(expanded)
    expect(setExpanded(expanded, 'cloud' as Fqn, true)).toBe(expanded)
    expect(setExpanded(expanded, 'amazon' as Fqn, false)).toBe(expanded)
    expect(setExpanded(expanded, 'cloud.next' as Fqn, false)).toEqual(set('cloud'))
  })
})

describe('moveInTree', () => {
  const press = (expanded: ReadonlySet<Fqn>, on: string, key: TreeKey): TreeMove => {
    const rows = treeRows(roots, expanded)
    return moveInTree(rows, rows.findIndex(r => r.element.id === on), key)
  }
  const all = set('cloud', 'cloud.next')

  it('goes up and down along the rows shown, into and out of nested elements', () => {
    expect(press(all, 'cloud.next', 'ArrowDown')).toEqual({ type: 'focus', id: 'cloud.next.backend' })
    expect(press(all, 'cloud.next.backend', 'ArrowDown')).toEqual({ type: 'focus', id: 'amazon' })
    expect(press(all, 'amazon', 'ArrowUp')).toEqual({ type: 'focus', id: 'cloud.next.backend' })
    expect(press(set(), 'cloud', 'ArrowDown')).toEqual({ type: 'focus', id: 'amazon' })
  })

  it('stays at the ends, and jumps to them', () => {
    expect(press(all, 'cloud', 'ArrowUp')).toEqual({ type: 'stay' })
    expect(press(all, 'amazon', 'ArrowDown')).toEqual({ type: 'stay' })
    expect(press(all, 'cloud.next', 'Home')).toEqual({ type: 'focus', id: 'cloud' })
    expect(press(all, 'cloud.next', 'End')).toEqual({ type: 'focus', id: 'amazon' })
    expect(press(all, 'cloud', 'Home')).toEqual({ type: 'stay' })
  })

  it('right expands, then goes to the first nested element; nothing on a leaf', () => {
    expect(press(set('cloud'), 'cloud.next', 'ArrowRight')).toEqual({ type: 'expand', id: 'cloud.next' })
    expect(press(all, 'cloud.next', 'ArrowRight')).toEqual({ type: 'focus', id: 'cloud.next.backend' })
    expect(press(all, 'cloud.ui', 'ArrowRight')).toEqual({ type: 'stay' })
  })

  it('left collapses, then goes to the parent; nothing on a collapsed root', () => {
    expect(press(all, 'cloud.next', 'ArrowLeft')).toEqual({ type: 'collapse', id: 'cloud.next' })
    expect(press(set('cloud'), 'cloud.next', 'ArrowLeft')).toEqual({ type: 'focus', id: 'cloud' })
    expect(press(all, 'cloud.next.backend', 'ArrowLeft')).toEqual({ type: 'focus', id: 'cloud.next' })
    expect(press(set(), 'amazon', 'ArrowLeft')).toEqual({ type: 'stay' })
  })
})
