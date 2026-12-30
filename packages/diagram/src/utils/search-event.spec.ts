import { describe, expect, it } from 'vitest'
import { isEscapeForPopover, isEventFromSearch } from './search-event'

const el = (dataset: Record<string, string> = {}) => ({ dataset }) as unknown as EventTarget

const eventWithPath = (...path: EventTarget[]) => ({ composedPath: () => path })

describe('isEventFromSearch', () => {
  it('detects events from inside the search overlay', () => {
    const input = el()
    const search = el({ likec4Search: 'true' })
    expect(isEventFromSearch(eventWithPath(input, search, el()))).toBe(true)
  })

  it('ignores events from overlays and the document', () => {
    expect(isEventFromSearch(eventWithPath(el(), el({ likec4Color: 'primary' })))).toBe(false)
    expect(isEventFromSearch(eventWithPath({} as EventTarget))).toBe(false)
  })
})

describe('isEscapeForPopover', () => {
  /**
   * A target in a root (the document, or a shadow root) that has an open popover, or not
   */
  const inRoot = (openPopover: boolean) =>
    ({
      getRootNode: () => ({
        querySelector: (selector: string) => openPopover && selector === '[data-mantine-escape-popover]' ? {} : null,
      }),
    }) as unknown as EventTarget

  it('leaves Escape to an open popover in the root of the event', () => {
    expect(isEscapeForPopover(eventWithPath(inRoot(true), el()))).toBe(true)
  })

  it('ignores events with no open popover, or with no target', () => {
    expect(isEscapeForPopover(eventWithPath(inRoot(false), el()))).toBe(false)
    expect(isEscapeForPopover(eventWithPath())).toBe(false)
    expect(isEscapeForPopover(eventWithPath(el()))).toBe(false)
  })
})
