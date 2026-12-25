import type { Element } from '../types'
import { anyPass, isNot, map, prop } from 'remeda'
import { describe, expect, it } from 'vitest'
import {
  ancestorsFqn,
  commonAncestor,
  compareFqnHierarchically,
  hierarchyDistance,
  isAncestor,
  isDescendantOf,
  parentFqn,
  sortByFqnHierarchically,
  sortNaturalByFqn,
  sortParentsFirst,
} from './fqn'
import { unsafePartial } from './unsafe'

const el = (id: string): Element => unsafePartial({ id: id as any })

// const parentFqn = typedParentFqn as (fqn: string) => string | null
// const ancestorsFqn = typedAncestorsFqn as (fqn: string) => string[]
// // const commonAncestor = typedCommonAncestor as (a: string, b: string) => string | null

describe('fqn utils', () => {
  describe('parentFqn', () => {
    it('should return null if no parent', () => {
      expect(parentFqn('a')).toBeNull()
    })
    it('should return parent', () => {
      expect(parentFqn('a.b')).toBe('a')
      expect(parentFqn('a.b.c')).toBe('a.b')
    })
  })

  describe('ancestorsFqn', () => {
    it('should return empty array if no parent', () => {
      expect(ancestorsFqn('a')).toEqual([])
    })
    it('should return ancestors if one parent', () => {
      expect(ancestorsFqn('a.b')).toEqual(['a'])
    })
    it('should return all ancestors', () => {
      expect(ancestorsFqn('a.b.c.d.e')).toEqual(['a.b.c.d', 'a.b.c', 'a.b', 'a'])
    })
  })

  describe('commonAncestor', () => {
    it('should return null if no common ancestor', () => {
      expect(commonAncestor('a', 'b')).toBeNull()
      expect(commonAncestor('a.b', 'c.d')).toBeNull()
    })

    it('should return common ancestor', () => {
      expect(commonAncestor('a.b', 'a.c')).toBe('a')
      expect(commonAncestor('a.b.c', 'a.b.e')).toBe('a.b')
      expect(commonAncestor('a.b.c.d.e', 'a.b.c.d')).toBe('a.b.c')
    })

    it('should not return project namespace of imported elements', () => {
      expect(commonAncestor('@owner.a', '@owner.b')).toBeNull()
      expect(commonAncestor('@owner.a', '@owner.b.c')).toBeNull()
      expect(commonAncestor('@owner.a', '@other.b')).toBeNull()
      expect(commonAncestor('@owner.a', 'b')).toBeNull()
    })

    it('should return common ancestor of imported elements', () => {
      expect(commonAncestor('@owner.a.api', '@owner.a.db')).toBe('@owner.a')
      expect(commonAncestor('@owner.a.b.c', '@owner.a.b.d')).toBe('@owner.a.b')
    })
  })

  describe('isAncestor', () => {
    it('should return true if ancestor', () => {
      expect(isAncestor('a', 'a.b')).toBe(true)
      expect(isAncestor('a.b', 'a.b.c')).toBe(true)
    })
    it('should return false if not ancestor', () => {
      expect(isAncestor('a', 'a')).toBe(false)
      expect(isAncestor('a', 'b')).toBe(false)
      expect(isAncestor('a.b', 'a')).toBe(false)
      expect(isAncestor('a.b', 'b.a')).toBe(false)
    })
  })

  describe('isDescendantOf', () => {
    const predicate = anyPass(['a', 'b', 'a.b', 'a.b.c'].map(e => isDescendantOf({ id: e })))

    it('should return true if isDescendantOf', () => {
      expect(predicate(el('b.c'))).toBe(true)
      expect(predicate(el('a.b.c.d.e'))).toBe(true)
    })
    it('should return false if not descendantOf', () => {
      expect(predicate(el('a'))).toBe(false)
      expect(predicate(el('c'))).toBe(false)
      expect(predicate(el('ac'))).toBe(false)
      expect(predicate(el('d.a.c'))).toBe(false)
    })
  })

  describe('notDescendantOf', () => {
    const predicate = isNot(anyPass(['a', 'b', 'a.b', 'a.b.c'].map(e => isDescendantOf({ id: e }))))

    it('should return true if notDescendantOf', () => {
      expect(predicate(el('c'))).toBe(true)
      expect(predicate(el('ac'))).toBe(true)
      expect(predicate(el('d.a.c'))).toBe(true)
      expect(predicate(el('a'))).toBe(true)
    })
    it('should return false if descendantOf', () => {
      expect(predicate(el('b.c'))).toBe(false)
      expect(predicate(el('a.b.c.d.e'))).toBe(false)
    })
  })

  describe('compareFqnHierarchically', () => {
    it('should compare hierarchically', () => {
      expect([
        'a',
        'b',
        'a.b',
        'a.b.c',
        'a.c.c',
      ].sort(compareFqnHierarchically)).toEqual([
        'a',
        'b',
        'a.b',
        'a.b.c',
        'a.c.c',
      ])
    })

    it('should preserve initial order', () => {
      expect(
        ['aaa', 'aa', 'a', 'aaa.c', 'aa.b', 'a.c', 'a.b'].sort(compareFqnHierarchically),
      ).toEqual(['aaa', 'aa', 'a', 'aaa.c', 'aa.b', 'a.c', 'a.b'])
    })
  })

  describe('sortNaturalByFqn', () => {
    it('should sort hierarchically', () => {
      expect(
        sortNaturalByFqn([
          el('a.b'),
          el('a'),
          el('a.c.a.b'),
          el('a.c.c'),
          el('b'),
          el('a.b.c'),
        ]).map(prop('id')),
      ).toEqual([
        'a',
        'b',
        'a.b',
        'a.b.c',
        'a.c.c',
        'a.c.a.b',
      ])
    })

    it('should sort natural', () => {
      expect(
        sortNaturalByFqn([
          el('b'),
          el('a.c.c'),
          el('a'),
          el('a.b1'),
          el('a.b2'),
          el('a.b10'),
          el('a.b2.c'),
        ]).map(prop('id')),
      ).toEqual([
        'a',
        'b',
        'a.b1',
        'a.b2',
        'a.b10',
        'a.b2.c',
        'a.c.c',
      ])
    })

    it('should sort natural (desc)', () => {
      expect(
        sortNaturalByFqn('desc')([
          el('b'),
          el('a.c.c'),
          el('a'),
          el('a.b1'),
          el('a.b2'),
          el('a.b10'),
          el('a.b2.c'),
        ]).map(prop('id')),
      ).toEqual([
        'a.b2.c',
        'a.c.c',
        'a.b1',
        'a.b2',
        'a.b10',
        'a',
        'b',
      ])
    })
  })

  describe('sortByFqnHierarchically', () => {
    it('should sort hierarchically', () => {
      expect(
        sortByFqnHierarchically([
          el('a.b'),
          el('a'),
          el('a.b.c'),
          el('a.c.a.b'),
          el('a.c.c'),
          el('b'),
        ]).map(prop('id')),
      ).toEqual([
        'a',
        'b',
        'a.b',
        'a.b.c',
        'a.c.c',
        'a.c.a.b',
      ])
    })

    it('should preserve initial order', () => {
      expect(
        sortByFqnHierarchically([
          el('b'),
          el('a.c.c'),
          el('a'),
          el('a.b10'),
          el('a.b2.c'),
          el('a.b1'),
          el('a.b2'),
        ]).map(prop('id')),
      ).toEqual([
        'b',
        'a',
        'a.b10',
        'a.b1',
        'a.b2',
        'a.c.c',
        'a.b2.c',
      ])
    })
  })

  describe('sortParentsFirst', () => {
    it('should preserve initial order', () => {
      expect(map(
        sortParentsFirst([
          el('a.c'),
          el('b'),
          el('a'),
          el('a.b.c'),
          el('a.b'),
        ]),
        prop('id'),
      )).toEqual([
        'a',
        'a.c',
        'b',
        'a.b',
        'a.b.c',
      ])
    })

    it('should sort hierarchically', () => {
      expect(map(
        sortParentsFirst([
          el('a.b'),
          el('a'),
          el('b.a'),
          el('a.c.c'),
          el('a.b.c'),
          el('a.c.a.b'),
          el('a.c'),
          el('b'),
        ]),
        prop('id'),
      )).toEqual([
        'a',
        'a.b',
        'b',
        'b.a',
        'a.c',
        'a.c.c',
        'a.b.c',
        'a.c.a.b',
      ])
    })

    it('should return empty array for empty input', () => {
      expect(sortParentsFirst([])).toEqual([])
    })

    it('should not mutate input and keep item identity', () => {
      const input = [el('a.b'), el('a'), el('c')]
      const copy = [...input]
      const result = sortParentsFirst(input)
      expect(input).toEqual(copy)
      expect(result).not.toBe(input)
      expect(new Set(result)).toEqual(new Set(input))
    })

    it('should pull ancestors when intermediate ones are missing', () => {
      expect(map(
        sortParentsFirst([
          el('a.b.c.d'),
          el('x'),
          el('a.b'),
          el('a'),
        ]),
        prop('id'),
      )).toEqual([
        'a',
        'a.b',
        'a.b.c.d',
        'x',
      ])
    })

    it('should not treat id prefixes without dot as ancestors', () => {
      expect(map(
        sortParentsFirst([
          el('ab.c'),
          el('a'),
          el('ab'),
        ]),
        prop('id'),
      )).toEqual([
        'ab',
        'ab.c',
        'a',
      ])
    })

    it('should keep duplicates', () => {
      const a1 = el('a')
      const a2 = el('a')
      const result = sortParentsFirst([el('a.b'), a1, a2])
      expect(map(result, prop('id'))).toEqual(['a', 'a', 'a.b'])
      expect(result[0]).toBe(a1)
      expect(result[1]).toBe(a2)
    })

    it('should keep the same item repeated in input', () => {
      const a = el('a')
      const ab = el('a.b')
      expect(sortParentsFirst([ab, a, ab, a])).toEqual([a, a, ab, ab])
    })
  })

  describe('hierarchyDistance', () => {
    const d = hierarchyDistance

    it('should return 0 if elements are the same', () => {
      expect.soft(d('a', 'a')).toBe(0)
      expect.soft(d('a.b.c', 'a.b.c')).toBe(0)
    })

    it('should return the correct distance for direct parent-child relationship', () => {
      expect.soft(d('a', 'a.b.c')).toBe(2)
      expect.soft(d('a.b', 'a.b.c')).toBe(1)
      expect.soft(d('a.b', 'a.b.c.d')).toBe(2)
      expect.soft(d('a.b.c', 'a.b')).toBe(1)
    })

    it('should return the correct distance for sibling elements', () => {
      expect.soft(d('a', 'b')).toBe(1)
      expect.soft(d('a.b.c', 'a.b.d')).toBe(1)
      expect.soft(d('a.b.c.d.e1', 'a.b.c.d.e2')).toBe(1)
    })

    it('should return the correct distance for elements with a common ancestor', () => {
      // d -> c -> e -> f
      expect.soft(d('a.b.c.d', 'a.b.e.f')).toBe(3)
      expect.soft(d('a.b.c1', 'a.b.c2.c3.c4.c5')).toBe(4)
      // 3 -> 2 -> a1 -> b1 -> 2 -> 3 -> 4 -> 5
      expect.soft(d('a.b.a1.2.3', 'a.b.b1.2.3.4.5')).toBe(7)
    })

    it('should return the correct distance for elements with no common ancestor', () => {
      expect.soft(d('a', 'b.c')).toBe(2)
      expect.soft(d('a', 'b.c.e')).toBe(3)
      expect.soft(d('a.b', 'c.e')).toBe(3)
      expect.soft(d('a.b.c', 'd.e.f.g')).toBe(6)
    })

    it('should return the same distance for imported elements as for local ones', () => {
      expect.soft(d('@owner.a', '@owner.b')).toBe(d('a', 'b'))
      expect.soft(d('@owner.a.c', '@owner.b.d')).toBe(d('a.c', 'b.d'))
      expect.soft(d('@owner.a.b.c', '@owner.a.b.d')).toBe(d('a.b.c', 'a.b.d'))
    })
  })
})
