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

  it('fits the new canvas when the user had not moved the view', ({ createDiagram, expect }) => {
    const diagram = createDiagram(withDynamicView)
    const first = diagram.canvas
    diagram.detachCanvas()
    first?.setViewport.mockClear()

    const second = diagram.attachCanvas()

    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(diagram.context.xystore).toBe(second.xystore)
    expect(second.setViewport).toHaveBeenCalled()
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
