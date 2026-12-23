import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleLocalLinkClick, interceptLocalLinks } from './interceptLocalLinks'

const resolved = 'file:///workspace/src/main.rs#L10-L30'

function mockAnchor(link: string | null) {
  return {
    closest: vi.fn((selector: string) =>
      selector === 'a[data-likec4-local-link]' && link !== null ? { getAttribute: () => link } : null
    ),
  }
}

function mockEvent(target: unknown) {
  return { target, preventDefault: vi.fn(), stopPropagation: vi.fn() } as unknown as MouseEvent
}

describe('handleLocalLinkClick', () => {
  const openLocal = vi.fn()

  afterEach(() => openLocal.mockClear())

  it('intercepts local link anchors and opens the resolved target', () => {
    const e = mockEvent(mockAnchor(resolved))
    handleLocalLinkClick(e, openLocal)
    expect(e.preventDefault).toHaveBeenCalled()
    expect(e.stopPropagation).toHaveBeenCalled()
    expect(openLocal).toHaveBeenCalledWith(resolved)
  })

  it('walks up to a parent anchor via closest()', () => {
    const nested = {
      closest: vi.fn((selector: string) => {
        if (selector === 'a[data-likec4-local-link]') {
          return { getAttribute: () => resolved }
        }
        return null
      }),
    }
    handleLocalLinkClick(mockEvent(nested), openLocal)
    expect(openLocal).toHaveBeenCalledWith(resolved)
  })

  it('does NOT intercept anchors without a local target', () => {
    const e = mockEvent(mockAnchor(null))
    handleLocalLinkClick(e, openLocal)
    expect(openLocal).not.toHaveBeenCalled()
    expect(e.preventDefault).not.toHaveBeenCalled()
  })

  it('does NOT open an empty local target', () => {
    const e = mockEvent(mockAnchor(''))
    handleLocalLinkClick(e, openLocal)
    expect(openLocal).not.toHaveBeenCalled()
  })

  it('does nothing when target has no closest method', () => {
    handleLocalLinkClick(mockEvent('text node'), openLocal)
    expect(openLocal).not.toHaveBeenCalled()
  })

  it('does nothing when target is null', () => {
    handleLocalLinkClick(mockEvent(null), openLocal)
    expect(openLocal).not.toHaveBeenCalled()
  })

  it.each([
    'button',
    '[role="button"]',
    'input',
    'select',
    'textarea',
  ])('skips interactive element inside a local link: %s', (tag) => {
    const target = {
      closest: vi.fn((selector: string) => {
        const selectors = selector.split(',').map(s => s.trim())
        if (selectors.some(s => s === tag || s.includes(tag))) {
          return { tagName: tag.toUpperCase() }
        }
        if (selector === 'a[data-likec4-local-link]') {
          return { getAttribute: () => resolved }
        }
        return null
      }),
    }
    const e = mockEvent(target)
    handleLocalLinkClick(e, openLocal)
    expect(openLocal).not.toHaveBeenCalled()
    expect(e.preventDefault).toHaveBeenCalled()
  })

  it('skips interactive element NOT inside a link (no preventDefault)', () => {
    const target = {
      closest: vi.fn((selector: string) => {
        const selectors = selector.split(',').map(s => s.trim())
        if (selectors.some(s => s === 'button')) {
          return { tagName: 'BUTTON' }
        }
        return null
      }),
    }
    const e = mockEvent(target)
    handleLocalLinkClick(e, openLocal)
    expect(openLocal).not.toHaveBeenCalled()
    expect(e.preventDefault).not.toHaveBeenCalled()
  })
})

describe('interceptLocalLinks wiring', () => {
  it('registers click (capture) and auxclick (bubble) listeners, cleanup removes them', () => {
    const openLocal = vi.fn()
    const calls: Array<{ type: string; capture: boolean; action: 'add' | 'remove' }> = []
    const listeners: Record<string, EventListener[]> = {}
    const mockDoc: Pick<Document, 'addEventListener' | 'removeEventListener'> = {
      addEventListener: vi.fn((type: string, handler: EventListener, options?: boolean | AddEventListenerOptions) => {
        const capture = typeof options === 'boolean' ? options : (options as AddEventListenerOptions)?.capture ?? false
        calls.push({ type, capture, action: 'add' })
        listeners[type] = listeners[type] || []
        listeners[type].push(handler)
      }) as Document['addEventListener'],
      removeEventListener: vi.fn(
        (type: string, handler: EventListener, options?: boolean | EventListenerOptions) => {
          const capture = typeof options === 'boolean' ? options : (options as EventListenerOptions)?.capture ?? false
          calls.push({ type, capture, action: 'remove' })
          listeners[type] = (listeners[type] || []).filter(h => h !== handler)
        },
      ) as Document['removeEventListener'],
    }

    const cleanup = interceptLocalLinks(openLocal, mockDoc)

    expect(listeners['click']).toHaveLength(1)
    expect(listeners['auxclick']).toHaveLength(1)
    expect(calls).toContainEqual({ type: 'click', capture: true, action: 'add' })
    expect(calls).toContainEqual({ type: 'auxclick', capture: false, action: 'add' })

    const event = mockEvent(mockAnchor(resolved))
    listeners['auxclick']?.[0]?.(event as unknown as Event)
    expect(openLocal).toHaveBeenCalledWith(resolved)

    cleanup()
    expect(listeners['click']).toHaveLength(0)
    expect(listeners['auxclick']).toHaveLength(0)
    expect(calls).toContainEqual({ type: 'click', capture: true, action: 'remove' })
    expect(calls).toContainEqual({ type: 'auxclick', capture: false, action: 'remove' })
  })
})
