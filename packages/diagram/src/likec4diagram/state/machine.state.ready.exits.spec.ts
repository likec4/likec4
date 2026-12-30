import type { Viewport } from '@xyflow/system'
import type { ExpectStatic } from 'vitest'
import type { Events } from './machine.setup'
import { scalar } from '@likec4/core/types'
import { describe, vi } from 'vitest'
import {
  type CreateDiagramOptions,
  type TestDiagram,
  dynamicView,
  elementView,
  it,
  stepId,
  viewEdge,
  viewNode,
} from './__tests__/fixtures'

/**
 * Every way out of a walkthrough or focus mode must end the session in full, once:
 * walkthrough and focus keep their teardown in exit and skip it only for a canvas detach,
 * so a path that forgets it would leave dimmed nodes, a hotkey listener or the viewport behind.
 */

type CreateDiagram = (options?: CreateDiagramOptions) => TestDiagram

const userViewport: Viewport = { x: 10, y: 20, zoom: 1.5 }

function isHighlighted(diagram: TestDiagram): boolean {
  const { xynodes, xyedges } = diagram.context
  return xynodes.some(n => n.data.dimmed)
    || xyedges.some(e => e.data.dimmed || e.data.active)
}

/**
 * The view as the user left it: nothing dimmed or active, no hotkeys,
 * the viewport back where the user had moved it (it comes back after a delay)
 */
function expectViewRestored(diagram: TestDiagram, expect: ExpectStatic) {
  expect(isHighlighted(diagram)).toBe(false)
  expect(diagram.snapshot.children['hotkey']).toBeUndefined()
  expect(diagram.context.viewportBefore).toBeNull()
  vi.runAllTimers()
  expect(diagram.canvas?.viewport).toEqual(userViewport)
  expect(diagram.context.viewportChangedManually).toBe(true)
}

describe('walkthrough - every exit ends the session', () => {
  function startWalkthrough(createDiagram: CreateDiagram, expect: ExpectStatic) {
    const diagram = createDiagram({
      view: dynamicView({ steps: 3 }),
      features: { enableFitView: true },
    })
    const stopped = vi.fn<() => void>()
    diagram.actor.on('walkthroughStopped', stopped)
    diagram.moveViewport(userViewport)
    diagram.send({ type: 'walkthrough.start', stepId: stepId(2) })

    // the walkthrough fits the step and highlights it
    expect(diagram.snapshot.matches({ ready: { walkthrough: 'active' } })).toBe(true)
    expect(isHighlighted(diagram)).toBe(true)
    expect(diagram.canvas?.viewport).not.toEqual(userViewport)
    return { diagram, stopped }
  }

  const exits: Array<[string, Events]> = [
    ['Esc', { type: 'key.esc' }],
    ['walkthrough.end', { type: 'walkthrough.end' }],
    ['a double click on the pane', { type: 'xyflow.paneDblClick' }],
  ]

  it.for(exits)('on %s', ([, event], { createDiagram, expect }) => {
    const { diagram, stopped } = startWalkthrough(createDiagram, expect)

    diagram.send(event)

    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(diagram.context.activeWalkthrough).toBeNull()
    expect(stopped).toHaveBeenCalledTimes(1)
    expectViewRestored(diagram, expect)
  })

  it('when the active step is removed from the model', ({ createDiagram, expect }) => {
    const { diagram, stopped } = startWalkthrough(createDiagram, expect)

    diagram.updateView(dynamicView({ steps: 1 }))

    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(diagram.context.activeWalkthrough).toBeNull()
    expect(stopped).toHaveBeenCalledTimes(1)
    expectViewRestored(diagram, expect)
  })

  it('when another view comes in', ({ createDiagram, expect }) => {
    const { diagram, stopped } = startWalkthrough(createDiagram, expect)

    diagram.updateView(elementView())

    expect(diagram.snapshot.matches({ ready: { walkthrough: 'active' } })).toBe(false)
    expect(diagram.context.activeWalkthrough).toBeNull()
    expect(diagram.snapshot.children['hotkey']).toBeUndefined()
    expect(stopped).toHaveBeenCalledTimes(1)
  })
})

describe('focus mode - every exit ends the focus', () => {
  // `a` and `b` are connected, focusing `a` dims `c`
  const view = elementView({
    nodes: [
      viewNode('a', { outEdges: [viewEdge('a', 'b').id] }),
      viewNode('b', { x: 300, inEdges: [viewEdge('a', 'b').id] }),
      viewNode('c', { x: 600 }),
    ],
    edges: [viewEdge('a', 'b')],
  })

  function focusOnA(createDiagram: CreateDiagram, expect: ExpectStatic) {
    const diagram = createDiagram({
      view,
      features: { enableFitView: true, enableFocusMode: true },
    })
    diagram.moveViewport(userViewport)
    diagram.send({ type: 'focus.node', nodeId: view.nodes[0]!.id })

    expect(diagram.snapshot.matches({ ready: { focused: 'active' } })).toBe(true)
    expect(isHighlighted(diagram)).toBe(true)
    expect(diagram.snapshot.children['hotkey']).toBeDefined()
    return diagram
  }

  it('fits the focused node and its neighbours on start', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      view,
      features: { enableFitView: true, enableFocusMode: true },
    })
    const [a, , c] = view.nodes
    diagram.send({ type: 'focus.node', nodeId: a!.id })
    vi.runAllTimers()
    const onA = diagram.canvas?.viewport

    diagram.send({ type: 'key.esc' })
    diagram.send({ type: 'focus.node', nodeId: c!.id })
    vi.runAllTimers()

    // `a` with `b` and `c` alone are different bounds: a fit of every node would give the same viewport
    expect(diagram.canvas?.viewport).not.toEqual(onA)
  })

  function expectFocusEnded(diagram: TestDiagram, expect: ExpectStatic) {
    expect(diagram.snapshot.matches({ ready: 'idle' })).toBe(true)
    expect(diagram.context.focusedNode).toBeNull()
    expect(diagram.context.autoUnfocusTimer).toBe(false)
    expectViewRestored(diagram, expect)
  }

  const exits: Array<[string, Events]> = [
    ['Esc', { type: 'key.esc' }],
    ['a click on the pane', { type: 'xyflow.paneClick' }],
    ['the auto unfocus', { type: 'focus.autoUnfocus' }],
  ]

  it.for(exits)('on %s', ([, event], { createDiagram, expect }) => {
    const diagram = focusOnA(createDiagram, expect)

    diagram.send(event)

    expectFocusEnded(diagram, expect)
  })

  it('on a click on the focused node', ({ createDiagram, expect }) => {
    const diagram = focusOnA(createDiagram, expect)
    const node = diagram.context.xynodes.find(n => n.id === 'a')
    expect(node).toBeDefined()

    diagram.send({ type: 'xyflow.nodeClick', node: node! })

    expectFocusEnded(diagram, expect)
  })

  it('moves the focus on a click on another node, without ending it', ({ createDiagram, expect }) => {
    const diagram = focusOnA(createDiagram, expect)
    const node = diagram.context.xynodes.find(n => n.id === 'c')
    expect(node).toBeDefined()

    diagram.send({ type: 'xyflow.nodeClick', node: node! })

    expect(diagram.snapshot.matches({ ready: { focused: 'active' } })).toBe(true)
    expect(diagram.context.focusedNode).toBe('c')
    // the viewport to return to is still the one before the focus started
    expect(diagram.context.viewportBefore?.value).toEqual(userViewport)

    diagram.send({ type: 'key.esc' })
    expectFocusEnded(diagram, expect)
  })

  it('cancels the auto unfocus, so it does not end the next focus', ({ createDiagram, expect }) => {
    const diagram = createDiagram({
      view,
      features: { enableFitView: true, enableFocusMode: true },
    })
    const [a, , c] = view.nodes
    diagram.send({ type: 'focus.node', nodeId: a!.id, autoUnfocus: true })
    expect(diagram.context.autoUnfocusTimer).toBe(true)
    vi.advanceTimersByTime(1000)
    diagram.send({ type: 'key.esc' })
    expect(diagram.context.autoUnfocusTimer).toBe(false)

    // a focus without the timer, past the first timer's deadline
    diagram.send({ type: 'focus.node', nodeId: c!.id })
    vi.advanceTimersByTime(5000)

    expect(diagram.snapshot.matches({ ready: 'focused' })).toBe(true)
    expect(diagram.context.focusedNode).toBe('c')
  })

  it('when another view comes in', ({ createDiagram, expect }) => {
    const diagram = focusOnA(createDiagram, expect)

    diagram.updateView(elementView({ id: scalar.ViewId('other-view') }))

    expect(diagram.snapshot.matches({ ready: { focused: 'active' } })).toBe(false)
    expect(diagram.context.focusedNode).toBeNull()
    expect(diagram.snapshot.children['hotkey']).toBeUndefined()
  })
})
