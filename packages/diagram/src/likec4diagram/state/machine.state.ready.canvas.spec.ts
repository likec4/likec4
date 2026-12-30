import { describe, vi } from 'vitest'
import { type CreateDiagramOptions, dynamicView, it, stepId } from './__tests__/fixtures'

const withDynamicView: CreateDiagramOptions = {
  view: dynamicView({ steps: 2 }),
  features: { enableFitView: true },
}

describe('detached state - canvas detach and attach', () => {
  it('waits in detached and releases the hotkeys and the print listener', ({ createDiagram, expect }) => {
    const diagram = createDiagram(withDynamicView)
    diagram.send({ type: 'walkthrough.start', stepId: stepId(1) })
    expect(diagram.snapshot.children['hotkey']).toBeDefined()
    expect(diagram.snapshot.children['mediaPrint']).toBeDefined()

    diagram.detachCanvas()

    expect(diagram.snapshot.matches('detached')).toBe(true)
    expect(diagram.snapshot.children['hotkey']).toBeUndefined()
    expect(diagram.snapshot.children['mediaPrint']).toBeUndefined()
  })

  it('keeps the walkthrough session across the trip, without stop and start events', ({ createDiagram, expect }) => {
    const diagram = createDiagram(withDynamicView)
    const started = vi.fn<() => void>()
    const stopped = vi.fn<() => void>()
    diagram.actor.on('walkthroughStarted', started)
    diagram.actor.on('walkthroughStopped', stopped)
    diagram.send({ type: 'walkthrough.start', stepId: stepId(2) })
    expect(started).toHaveBeenCalledTimes(1)

    diagram.detachCanvas()
    expect(diagram.context.activeWalkthrough?.stepId).toBe(stepId(2))

    diagram.attachCanvas()

    expect(diagram.snapshot.matches({ ready: { walkthrough: 'active' } })).toBe(true)
    expect(diagram.context.activeWalkthrough?.stepId).toBe(stepId(2))
    expect(diagram.snapshot.children['hotkey']).toBeDefined()
    expect(diagram.snapshot.children['mediaPrint']).toBeDefined()
    expect(started).toHaveBeenCalledTimes(1)
    expect(stopped).not.toHaveBeenCalled()

    // and it still ends as usual
    diagram.send({ type: 'key.esc' })
    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(diagram.context.activeWalkthrough).toBeNull()
    expect(stopped).toHaveBeenCalledTimes(1)
  })

  it('keeps focus mode across the trip', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ ...withDynamicView, features: { enableFitView: true, enableFocusMode: true } })
    const [node] = diagram.context.view.nodes
    expect(node).toBeDefined()
    diagram.send({ type: 'focus.node', nodeId: node!.id })
    expect(diagram.snapshot.matches({ ready: 'focused' })).toBe(true)

    diagram.detachCanvas()
    diagram.attachCanvas()

    expect(diagram.snapshot.matches({ ready: { focused: 'active' } })).toBe(true)
    expect(diagram.context.focusedNode).toBe(node!.id)
    expect(diagram.snapshot.children['hotkey']).toBeDefined()

    diagram.send({ type: 'key.esc' })
    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(diagram.context.focusedNode).toBeNull()
  })

  it('fits the focused node again, not the whole diagram', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ ...withDynamicView, features: { enableFitView: true, enableFocusMode: true } })
    const [node] = diagram.context.view.nodes
    diagram.send({ type: 'focus.node', nodeId: node!.id })
    vi.runAllTimers()
    const focusedViewport = diagram.canvas?.viewport
    diagram.detachCanvas()

    const second = diagram.attachCanvas()
    vi.runAllTimers()

    expect(diagram.context.viewportChangedManually).toBe(false)
    expect(second.viewport).toEqual(focusedViewport)
    // one move, without animation
    expect(second.setViewport).toHaveBeenCalledTimes(1)
    expect(second.setViewport.mock.lastCall?.[1]).toBeUndefined()
  })

  it('puts back the viewport the user left during a walkthrough', ({ createDiagram, expect }) => {
    const diagram = createDiagram(withDynamicView)
    diagram.send({ type: 'walkthrough.start', stepId: stepId(1) })
    vi.runAllTimers()
    diagram.moveViewport({ x: 30, y: 40, zoom: 0.5 })
    diagram.detachCanvas()

    const second = diagram.attachCanvas()
    vi.runAllTimers()

    expect(second.viewport).toEqual({ x: 30, y: 40, zoom: 0.5 })
    expect(second.setViewport).toHaveBeenCalledTimes(1)
    expect(second.setViewport.mock.lastCall?.[1]).toBeUndefined()
    expect(diagram.snapshot.matches({ ready: { walkthrough: 'active' } })).toBe(true)
  })

  it('keeps the user viewport in focus mode across two trips and a resize', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ ...withDynamicView, features: { enableFitView: true, enableFocusMode: true } })
    const [node] = diagram.context.view.nodes
    diagram.send({ type: 'focus.node', nodeId: node!.id })
    vi.runAllTimers()
    diagram.moveViewport({ x: 30, y: 40, zoom: 0.5 })

    // the restore on attach is a programmatic move, it must not count as a fit
    diagram.detachCanvas()
    diagram.attachCanvas()
    vi.runAllTimers()
    diagram.detachCanvas()
    const canvas = diagram.attachCanvas()
    // the canvas gets its size back
    diagram.send({ type: 'xyflow.resized' })
    vi.runAllTimers()

    expect(diagram.snapshot.matches({ ready: { focused: 'active' } })).toBe(true)
    expect(diagram.context.viewportChangedManually).toBe(true)
    expect(diagram.context.viewport).toEqual({ x: 30, y: 40, zoom: 0.5 })
    expect(canvas.viewport).toEqual({ x: 30, y: 40, zoom: 0.5 })
  })

  it('takes model updates of the same view while detached', ({ createDiagram, expect }) => {
    const diagram = createDiagram(withDynamicView)
    const stopped = vi.fn<() => void>()
    diagram.actor.on('walkthroughStopped', stopped)
    diagram.send({ type: 'walkthrough.start', stepId: stepId(2) })
    diagram.detachCanvas()

    // the active step is gone from the model
    diagram.updateView(dynamicView({ steps: 1 }))
    expect(diagram.snapshot.matches('detached')).toBe(true)
    expect(diagram.context.xyedges.map(e => e.id)).toEqual([stepId(1)])

    // back on a canvas, the walkthrough finds no step and ends
    diagram.attachCanvas()
    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(stopped).toHaveBeenCalledTimes(1)
  })

  it('fits an update of the view only if its area changes', ({ createDiagram, expect }) => {
    const diagram = createDiagram(withDynamicView)
    vi.runAllTimers()
    // brought to a node, not by the user
    const centered = { x: 30, y: 40, zoom: 2 }
    diagram.canvas?.setViewport(centered)
    diagram.send({ type: 'xyflow.viewportMoved', viewport: centered, manually: false })
    expect(diagram.context.viewportChangedManually).toBe(false)

    const { view } = diagram.context
    diagram.updateView({ ...view, title: 'Same area' })
    vi.runAllTimers()
    expect(diagram.context.view.title).toBe('Same area')
    expect(diagram.canvas?.viewport).toEqual(centered)

    diagram.updateView({ ...view, bounds: { ...view.bounds, width: view.bounds.width * 2 } })
    vi.runAllTimers()
    expect(diagram.canvas?.viewport).not.toEqual(centered)
  })

  it('puts the fitted viewport on the new canvas, without animation', ({ createDiagram, expect }) => {
    const diagram = createDiagram(withDynamicView)
    vi.runAllTimers()
    const first = diagram.canvas
    const fitted = first?.viewport
    diagram.detachCanvas()
    first?.setViewport.mockClear()

    const second = diagram.attachCanvas()

    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(diagram.context.xystore).toBe(second.xystore)
    // one move, no animation options, to the fitted viewport (rounded to whole pixels)
    expect(second.setViewport).toHaveBeenCalledTimes(1)
    expect(second.setViewport).toHaveBeenCalledWith(
      { x: Math.round(fitted!.x), y: Math.round(fitted!.y), zoom: fitted!.zoom },
      undefined,
    )
    expect(first?.setViewport).not.toHaveBeenCalled()
  })

  it('puts back the viewport the user left', ({ createDiagram, expect }) => {
    const diagram = createDiagram(withDynamicView)
    diagram.moveViewport({ x: 10, y: 20, zoom: 1.5 })
    diagram.detachCanvas()

    const second = diagram.attachCanvas()

    expect(second.viewport).toEqual({ x: 10, y: 20, zoom: 1.5 })
  })

  it('stops the editor sync while detached and starts it again on attach', ({ createDiagram, expect }) => {
    const diagram = createDiagram({ ...withDynamicView, features: { enableEditor: true, enableReadOnly: false } })
    expect(diagram.snapshot.children['editor']).toBeDefined()

    diagram.detachCanvas()
    expect(diagram.snapshot.children['editor']).toBeUndefined()

    diagram.attachCanvas()
    expect(diagram.snapshot.children['editor']).toBeDefined()
  })
})
