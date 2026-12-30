import { describe, it } from 'vitest'
import { currentSection } from './current-section'

describe('currentSection', () => {
  const sections = (scrolled: number) => [
    { id: 'overview', top: 0 - scrolled },
    { id: 'views', top: 300 - scrolled },
    { id: 'relationships', top: 500 - scrolled },
  ]
  const at = (top: number) => currentSection(sections(top), { top, max: 400 })

  it('is the first one at the start of the page', ({ expect }) => {
    expect(at(0)).toBe('overview')
    expect(at(200)).toBe('overview')
  })

  it('is the last one that has reached the head, or is about to', ({ expect }) => {
    expect(at(275)).toBe('overview')
    expect(at(276)).toBe('views')
    expect(at(350)).toBe('views')
  })

  it('is the last one at the end of the page, where it cannot reach the head', ({ expect }) => {
    expect(at(400)).toBe('relationships')
    // a zoomed page ends on a fraction
    expect(at(399.4)).toBe('relationships')
  })

  it('is the first one where the page does not scroll', ({ expect }) => {
    expect(currentSection(sections(0), { top: 0, max: 0 })).toBe('overview')
  })

  it('is none without sections', ({ expect }) => {
    expect(currentSection([], { top: 0, max: 0 })).toBeNull()
  })
})
