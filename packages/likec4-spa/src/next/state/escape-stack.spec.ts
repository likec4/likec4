import { describe, expect, it, vi } from 'vitest'
import { createEscapeStack } from './escape-stack'

// the module makes the stack of the page
vi.hoisted(() => {
  vi.stubGlobal('document', new EventTarget())
})

function press(target: EventTarget, props: { key?: string; isComposing?: boolean } = {}) {
  const event = Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape', ...props })
  target.dispatchEvent(event)
  return event
}

/** A page whose events come from a field (an input, a dialog) */
class Field extends EventTarget {
  closest() {
    return this
  }
}

/** A page with an open popover */
class PageWithPopover extends EventTarget {
  getRootNode() {
    return { querySelector: () => ({}) }
  }
}

describe('EscapeStack', () => {
  it('gives an Escape to the last one added, and to the one before once that is removed', () => {
    const page = new EventTarget()
    const stack = createEscapeStack(page)
    const first = vi.fn()
    const second = vi.fn()
    stack.push(first)
    const removeSecond = stack.push(second)

    press(page)
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()

    removeSecond()
    press(page)
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).toHaveBeenCalledTimes(1)
  })

  it('removes a handler from the middle, once', () => {
    const page = new EventTarget()
    const stack = createEscapeStack(page)
    const calls: string[] = []
    const add = (name: string) =>
      stack.push(() => {
        calls.push(name)
        return false
      })
    add('first')
    const removeMiddle = add('middle')
    add('last')

    removeMiddle()
    removeMiddle()
    press(page)
    expect(calls).toEqual(['last', 'first'])
  })

  it('passes an Escape on when the handler returns false, and leaves it to the page when all do', () => {
    const page = new EventTarget()
    const stack = createEscapeStack(page)
    const first = vi.fn()
    const removeFirst = stack.push(first)
    stack.push(() => false)

    expect(press(page).defaultPrevented).toBe(true)
    expect(first).toHaveBeenCalledTimes(1)

    removeFirst()
    expect(press(page).defaultPrevented).toBe(false)
  })

  it('offers it by levels, whenever the handlers were added', () => {
    const page = new EventTarget()
    const stack = createEscapeStack(page)
    const calls: string[] = []
    const add = (level: 'diagram' | 'inspector' | 'relationships' | 'overlay') =>
      stack.push(() => {
        calls.push(level)
        return false
      }, level)
    add('overlay')
    add('inspector')
    add('relationships')
    add('diagram')

    press(page)
    expect(calls).toEqual(['overlay', 'relationships', 'inspector', 'diagram'])
  })

  it('a handler may remove itself', () => {
    const page = new EventTarget()
    const stack = createEscapeStack(page)
    const first = vi.fn()
    stack.push(first)
    const remove = stack.push(() => remove())

    press(page)
    expect(first).not.toHaveBeenCalled()
    press(page)
    expect(first).toHaveBeenCalledTimes(1)
  })

  it('takes an Escape from a field only with an overlay', () => {
    const page = new Field()
    const stack = createEscapeStack(page)
    const inspector = vi.fn()
    const overlay = vi.fn()
    stack.push(inspector, 'inspector')

    expect(press(page).defaultPrevented).toBe(false)
    expect(inspector).not.toHaveBeenCalled()

    stack.push(overlay)
    expect(press(page).defaultPrevented).toBe(true)
    expect(overlay).toHaveBeenCalledTimes(1)
  })

  it('leaves other keys, a composition and an open popover alone', () => {
    const page = new EventTarget()
    const withPopover = new PageWithPopover()
    const handler = vi.fn()
    createEscapeStack(page).push(handler)
    createEscapeStack(withPopover).push(handler)

    press(page, { key: 'Enter' })
    press(page, { isComposing: true })
    press(withPopover)
    expect(handler).not.toHaveBeenCalled()
  })

  it('listens only while there is a handler', () => {
    const page = new EventTarget()
    const add = vi.spyOn(page, 'addEventListener')
    const remove = vi.spyOn(page, 'removeEventListener')
    const stack = createEscapeStack(page)
    expect(add).not.toHaveBeenCalled()

    const removeFirst = stack.push(() => {})
    const removeSecond = stack.push(() => {}, 'diagram')
    expect(add).toHaveBeenCalledTimes(1)

    removeFirst()
    expect(remove).not.toHaveBeenCalled()
    removeSecond()
    expect(remove).toHaveBeenCalledTimes(1)
  })
})
