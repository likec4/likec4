import type { Viewport } from '@xyflow/system'
import { scalar } from '@likec4/core/types'
import { describe, vi } from 'vitest'
import { elementView, it, viewNode } from './__tests__/fixtures'
import { calcViewportForBounds, viewBounds } from './utils'

/**
 * To an element in another view (from the search, or the inspector of the host): the view is shown,
 * the element is focused for a while, then the whole view is back.
 */
describe('an element revealed in another view', () => {
  const from = elementView({ nodes: [viewNode('a')] })
  const to = {
    ...elementView({
      nodes: [viewNode('b'), viewNode('c', { x: 2000, y: 1500 })],
    }),
    id: scalar.ViewId('other'),
    bounds: { x: 0, y: 0, width: 2320, height: 1680 },
  }
  const userViewport: Viewport = { x: 10, y: 20, zoom: 1.5 }

  it('returns to the whole view, not to where the camera was on its way there', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      view: from,
      features: { enableFitView: true, enableFocusMode: true },
    })
    diagram.moveViewport(userViewport)

    diagram.send({ type: 'navigate.to', viewId: to.id, focusOnElement: scalar.Fqn('b') })
    diagram.updateView(to)
    vi.advanceTimersByTime(1000)

    const whole = calcViewportForBounds(diagram.context, viewBounds(diagram.context))
    expect(diagram.snapshot.matches({ ready: { focused: 'active' } })).toBe(true)
    expect(diagram.canvas?.viewport).not.toEqual(whole)

    vi.runAllTimers()
    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(diagram.canvas?.viewport.zoom).toBeCloseTo(whole.zoom)
    expect(diagram.canvas?.viewport.x).toBeCloseTo(whole.x, -1)
    expect(diagram.canvas?.viewport.y).toBeCloseTo(whole.y, -1)
    expect(diagram.context.viewportChangedManually).toBe(false)
  })

  it('does not focus it if yet another view comes in meanwhile', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      view: from,
      features: { enableFitView: true, enableFocusMode: true },
    })
    diagram.send({ type: 'navigate.to', viewId: to.id, focusOnElement: scalar.Fqn('b') })
    diagram.updateView(to)
    vi.advanceTimersByTime(100)
    diagram.updateView(from)
    vi.advanceTimersByTime(1000)

    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(diagram.context.focusedNode).toBeNull()
  })
})
