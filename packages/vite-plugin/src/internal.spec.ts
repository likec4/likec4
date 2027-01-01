import { computed } from 'nanostores'
import { describe, it, vi } from 'vitest'
import { deepEqual, hotAtom, keepOnHotUpdate } from './internal'

describe('hotAtom', () => {
  it('is the same atom in every copy of the module, with the latest value', ({ expect }) => {
    const hot = { data: {} }
    // Each call is an evaluation of the module after a hot update
    const copies = ['v1', 'v2', 'v3'].map(value => hotAtom(hot, '$data', value))

    expect(new Set(copies).size).toBe(1)
    expect(copies[0]!.value).toBe('v3')
  })

  it('updates stores created by the first copy', ({ expect }) => {
    const hot = { data: {} }
    const evaluate = (value: number) => {
      const $data = hotAtom(hot, '$data', value)
      return keepOnHotUpdate(hot, '$double', () => computed($data, v => v * 2))
    }
    const $first = evaluate(1)
    const listener = vi.fn()
    const unsubscribe = $first.listen(listener)
    const $second = evaluate(2)
    unsubscribe()

    expect($second).toBe($first)
    expect(listener).toHaveBeenCalledOnce()
    expect($first.get()).toBe(4)
  })

  it('does not notify if the value is equal', ({ expect }) => {
    const hot = { data: {} }
    const listener = vi.fn()
    hotAtom(hot, '$data', { a: 1 }, deepEqual).listen(listener)
    hotAtom(hot, '$data', { a: 1 }, deepEqual)
    expect(listener).not.toHaveBeenCalled()
  })

  it('creates a new atom without hot updates', ({ expect }) => {
    expect(hotAtom(undefined, '$data', 1)).not.toBe(hotAtom(undefined, '$data', 1))
  })
})
