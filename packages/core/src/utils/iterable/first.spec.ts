import { describe, expect, it } from 'vitest'
import { ifirst } from './first'
import { ihead } from './head'

describe('ifirst', () => {
  it('should take first N elements in data-first style', () => {
    const input = [1, 2, 3, 4, 5]
    const result = [...ifirst(input, 3)]
    expect(result).toEqual([1, 2, 3])
  })

  it('should take first N elements in composition style', () => {
    const input = [1, 2, 3, 4, 5]
    const result = [...ifirst(3)(input)]
    expect(result).toEqual([1, 2, 3])
  })

  it('should work with Set', () => {
    const input = new Set([1, 2, 3, 4, 5])
    const result = [...ifirst(input, 2)]
    expect(result).toEqual([1, 2])
  })

  it('should handle empty iterables', () => {
    const input: number[] = []
    const result = [...ifirst(input, 3)]
    expect(result).toEqual([])
  })

  it('should handle count larger than iterable length', () => {
    const input = [1, 2, 3]
    const result = [...ifirst(input, 10)]
    expect(result).toEqual([1, 2, 3])
  })

  it('should throw error for zero count', () => {
    expect(() => ifirst([], 0)).toThrow('Count must be a positive number')
  })

  it('should throw error for negative count', () => {
    expect(() => ifirst([], -1)).toThrow('Count must be a positive number')
  })

  it('should work with strings', () => {
    const input = 'hello'
    const result = [...ifirst(input, 3)]
    expect(result).toEqual(['h', 'e', 'l'])
  })

  it('should work with generators', () => {
    function* numbers() {
      yield 1
      yield 2
      yield 3
      yield 4
      yield 5
    }
    const result = [...ifirst(numbers(), 3)]
    expect(result).toEqual([1, 2, 3])
  })
})

describe('ihead', () => {
  it('should return first element', () => {
    const input = [1, 2, 3, 4, 5]
    const result = ihead(input)
    expect(result).toEqual(1)
  })

  it('should return undefined for empty iterable', () => {
    const result = ihead(new Set<number>())
    expect(result).toBeUndefined()
  })

  it('should work with Set', () => {
    const input = new Set([1, 2, 3, 4, 5])
    const result = ihead(input)
    expect(result).toEqual(1)
  })

  it('should work with strings', () => {
    const input = 'hello'
    const result = ihead(input)
    expect(result).toEqual('h')
  })

  it('should work with generators', () => {
    function* numbers() {
      yield 1
      expect.unreachable('Generator should stop after first yield')
    }
    const result = ihead(numbers())
    expect(result).toEqual(1)
  })
})
