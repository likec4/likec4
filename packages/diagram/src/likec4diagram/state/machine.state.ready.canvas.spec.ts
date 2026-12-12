import type { LayoutedDynamicView, NonEmptyArray, Point } from '@likec4/core/types'
import type { XYFlowInstance, XYStoreApi } from '../../hooks/useXYFlow'
import type { Types } from '../types'
import { scalar } from '@likec4/core/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createActor, fromCallback } from 'xstate'
import { type EnabledFeatures, DefaultFeatures } from '../../context/DiagramFeatures'
import { diagramMachine } from './machine'

const mockViewEdge = (stepnum: number) => ({
  id: scalar.EdgeId(`step-0${stepnum}`),
  parent: null,
  source: scalar.NodeId('source-node'),
  target: scalar.NodeId('target-node'),
  label: `step ${stepnum}`,
  relations: [],
  color: 'primary' as const,
  line: 'dashed' as const,
  points: [[0, 0], [100, 100]] as NonEmptyArray<Point>,
})

const mockView = {
  _type: 'dynamic' as const,
  _stage: 'layouted' as const,
  id: scalar.ViewId('view:dynamic-diagram'),
  title: 'Diagram Dynamic View',
  description: null,
  tags: null,
  links: null,
  hash: 'mock-hash-diagram',
  autoLayout: { direction: 'TB' as const },
  nodes: [],
  edges: [mockViewEdge(1), mockViewEdge(2)],
  bounds: { x: 0, y: 0, width: 800, height: 600 },
  variant: 'diagram' as const,
  flow: [],
  sequenceLayout: {
    actors: [],
    compounds: [],
    subflows: [],
    steps: [],
    bounds: { x: 0, y: 0, width: 800, height: 600 },
  },
} satisfies LayoutedDynamicView

// Intentional partial stub: only the fields the machine reads are set.
const mockStepEdge = (stepnum: number) =>
  ({
    id: `step-0${stepnum}`,
    type: 'relationship',
    source: 'source-node',
    target: 'target-node',
    data: {
      id: scalar.StepPath(`0${stepnum}`),
      stepnum,
      points: [[0, 0], [100, 100]],
    },
  }) as unknown as Types.Edge

const mockInternalNode = (id: string, x: number) => ({
  id,
  position: { x, y: 0 },
  measured: { width: 200, height: 100 },
  internals: { positionAbsolute: { x, y: 0 } },
  data: {},
})

/**
 * A canvas as the machine sees it: the xyflow store and instance.
 * Partial stubs, only what the machine calls; `setViewport` records the viewport moves.
 */
function mockCanvas(transform: [number, number, number] = [0, 0, 1]) {
  const setViewport = vi.fn(() => Promise.resolve(true))
  const xystore = {
    getState: () => ({
      width: 800,
      height: 600,
      transform,
      panZoom: { setViewport },
      panBy: async () => false,
      resetSelectedElements: () => {},
      nodeOrigin: [0, 0] as [number, number],
      nodeLookup: new Map([
        ['source-node', mockInternalNode('source-node', 0)],
        ['target-node', mockInternalNode('target-node', 400)],
      ]),
    }),
    setState: () => {},
    subscribe: () => () => {},
  } as unknown as XYStoreApi
  const instance = {
    getViewport: () => ({ x: transform[0], y: transform[1], zoom: transform[2] }),
    setViewport: () => Promise.resolve(true),
    getZoom: () => transform[2],
    getInternalNode: (_id: string) => undefined,
    flowToScreenPosition: (pt: { x: number; y: number }) => pt,
    fitView: async () => true,
  } as unknown as XYFlowInstance
  return { xystore, instance, setViewport }
}

function createTestActor(canvas: ReturnType<typeof mockCanvas>, features: Partial<EnabledFeatures> = {}) {
  const actor = createActor(
    diagramMachine.provide({
      actors: {
        // both listen to window / document: no-ops in Node.js
        mediaPrint: fromCallback(() => () => {}),
        hotkey: fromCallback(() => () => {}),
        // the editor talks to the editor port: a no-op stand-in
        editor: fromCallback(() => () => {}) as never,
      },
    }),
    {
      input: {
        view: mockView,
        zoomable: true,
        pannable: true,
        fitView: true,
        nodesDraggable: false,
        nodesSelectable: false,
        fitViewPadding: {},
        where: null,
        features: { ...DefaultFeatures, enableFitView: true, ...features },
      },
    },
  )
  actor.start()
  actor.send({ type: 'canvas.attach', instance: canvas.instance, xystore: canvas.xystore })
  actor.send({
    type: 'update.view',
    view: mockView,
    source: 'external',
    xynodes: [],
    xyedges: [mockStepEdge(1), mockStepEdge(2)],
  })
  return actor
}

describe('ready state - canvas detach and attach', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps the walkthrough while the canvas is away and stops listening to hotkeys', () => {
    const actor = createTestActor(mockCanvas())
    actor.send({ type: 'walkthrough.start', stepId: scalar.StepPath('01') })
    expect(actor.getSnapshot().children['hotkey']).toBeDefined()

    actor.send({ type: 'canvas.detach' })

    const snapshot = actor.getSnapshot()
    expect(snapshot.matches({ ready: 'walkthrough' })).toBe(true)
    expect(snapshot.context.activeWalkthrough?.stepId).toBe('step-01')
    expect(snapshot.context.canvasAttached).toBe(false)
    expect(snapshot.children['hotkey']).toBeUndefined()

    actor.stop()
  })

  it('moves no viewport while detached, and fits the new canvas when it attaches', () => {
    const first = mockCanvas()
    const actor = createTestActor(first)
    actor.send({ type: 'canvas.detach' })
    first.setViewport.mockClear()

    actor.send({ type: 'xyflow.fitDiagram' })
    vi.runAllTimers()
    expect(first.setViewport).not.toHaveBeenCalled()

    const second = mockCanvas()
    actor.send({ type: 'canvas.attach', instance: second.instance, xystore: second.xystore })

    expect(actor.getSnapshot().context.canvasAttached).toBe(true)
    expect(actor.getSnapshot().context.xystore).toBe(second.xystore)
    expect(second.setViewport).toHaveBeenCalled()
    expect(first.setViewport).not.toHaveBeenCalled()

    actor.stop()
  })

  it('puts back the viewport the user left when the canvas attaches again', () => {
    const first = mockCanvas([10, 20, 1.5])
    const actor = createTestActor(first)
    actor.send({ type: 'xyflow.viewportMoved', manually: true, viewport: { x: 10, y: 20, zoom: 1.5 } })
    actor.send({ type: 'canvas.detach' })

    const second = mockCanvas()
    actor.send({ type: 'canvas.attach', instance: second.instance, xystore: second.xystore })

    expect(second.setViewport).toHaveBeenCalledWith({ x: 10, y: 20, zoom: 1.5 }, undefined)

    actor.stop()
  })

  it('restarts the hotkeys when the canvas attaches during a walkthrough', () => {
    const actor = createTestActor(mockCanvas())
    actor.send({ type: 'walkthrough.start', stepId: scalar.StepPath('01') })
    actor.send({ type: 'canvas.detach' })

    const second = mockCanvas()
    actor.send({ type: 'canvas.attach', instance: second.instance, xystore: second.xystore })

    expect(actor.getSnapshot().children['hotkey']).toBeDefined()
    expect(actor.getSnapshot().matches({ ready: 'walkthrough' })).toBe(true)

    actor.stop()
  })

  it('stops the editor sync while detached and starts it again on attach', () => {
    const actor = createTestActor(mockCanvas(), { enableEditor: true, enableReadOnly: false })
    expect(actor.getSnapshot().children['editor']).toBeDefined()

    actor.send({ type: 'canvas.detach' })
    expect(actor.getSnapshot().children['editor']).toBeUndefined()

    const second = mockCanvas()
    actor.send({ type: 'canvas.attach', instance: second.instance, xystore: second.xystore })
    expect(actor.getSnapshot().children['editor']).toBeDefined()

    actor.stop()
  })
})
