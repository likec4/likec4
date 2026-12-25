import type { DiagramView, LayoutedDynamicView, LayoutedElementView } from '@likec4/core/types'
import type { XYFlowInstance, XYStoreApi } from '../../hooks/useXYFlow'
import { scalar } from '@likec4/core/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createActor, fromCallback } from 'xstate'
import { DefaultFeatures } from '../../context/DiagramFeatures'
import { diagramMachine } from './machine'

// Minimal mock views — use `satisfies` so TypeScript validates the shapes.
// `scalar.ViewId()` is required because the `id` field is a branded type.
const mockElementView = {
  _type: 'element' as const,
  _stage: 'layouted' as const,
  id: scalar.ViewId('view:element'),
  title: 'Element View',
  description: null,
  tags: null,
  links: null,
  hash: 'mock-hash-element',
  autoLayout: { direction: 'TB' as const },
  nodes: [],
  edges: [],
  bounds: { x: 0, y: 0, width: 800, height: 600 },
} satisfies LayoutedElementView

const mockDiagramDynamicView = {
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
  edges: [],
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

const mockSequenceDynamicView = {
  _type: 'dynamic' as const,
  _stage: 'layouted' as const,
  id: scalar.ViewId('view:dynamic-sequence'),
  title: 'Sequence Dynamic View',
  description: null,
  tags: null,
  links: null,
  hash: 'mock-hash-sequence',
  autoLayout: { direction: 'TB' as const },
  nodes: [],
  edges: [],
  bounds: { x: 0, y: 0, width: 800, height: 600 },
  variant: 'sequence' as const,
  flow: [],
  sequenceLayout: {
    actors: [],
    compounds: [],
    subflows: [],
    steps: [],
    bounds: { x: 0, y: 0, width: 800, height: 600 },
  },
} satisfies LayoutedDynamicView

// XYStore and XYFlow are intentional partial stubs: only the methods the machine
// actually calls are implemented, so satisfies cannot be used here.
const mockXYStore = {
  getState: () => ({
    width: 800,
    height: 600,
    transform: [0, 0, 1] as [number, number, number],
    panZoom: undefined,
    panBy: async () => false,
  }),
  setState: () => {},
  subscribe: () => () => {},
} as unknown as XYStoreApi

const mockXYFlow = {
  getViewport: () => ({ x: 0, y: 0, zoom: 1 }),
  setViewport: () => Promise.resolve(true),
  getInternalNode: (_id: string) => undefined,
  flowToScreenPosition: (pt: { x: number; y: number }) => pt,
  fitView: async () => true,
} as unknown as XYFlowInstance

/**
 * Creates a test actor for the diagram machine and starts it.
 * Overrides mediaPrintActorLogic with a no-op to avoid window.addEventListener in Node.js.
 */
function createTestActor(initialView: DiagramView) {
  const actor = createActor(
    diagramMachine.provide({
      actors: {
        // mediaPrint actor uses window.addEventListener — replace with no-op for tests
        mediaPrint: fromCallback(() => () => {}),
        // hotkey actor uses document.body, also replaced
        hotkey: fromCallback(() => () => {}),
      },
    }),
    {
      input: {
        view: initialView,
        xystore: mockXYStore,
        zoomable: true,
        pannable: true,
        nodesDraggable: false,
        nodesSelectable: false,
        fitViewPadding: {},
        where: null,
        features: DefaultFeatures,
      },
    },
  )
  actor.start()
  return actor
}

/**
 * Advances the machine from `initializing` to `ready` state by sending the two
 * events required by the initializing state: xyflow.init and update.view.
 */
function advanceToReady(actor: ReturnType<typeof createTestActor>, view: DiagramView) {
  actor.send({ type: 'xyflow.init', instance: mockXYFlow })
  actor.send({
    type: 'update.view',
    view,
    source: 'external',
    xynodes: [],
    xyedges: [],
  })
}

describe('navigating state - dynamicViewVariant', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('sets dynamicViewVariant to "sequence" when navigating from a non-dynamic view', () => {
    const actor = createTestActor(mockElementView)

    advanceToReady(actor, mockElementView)

    actor.send({
      type: 'update.view',
      view: mockSequenceDynamicView,
      source: 'external',
      xynodes: [],
      xyedges: [],
    })

    expect(actor.getSnapshot().context.dynamicViewVariant).toBe('sequence')

    actor.stop()
  })

  it('sets dynamicViewVariant to "sequence" when navigating from a diagram-variant dynamic view', () => {
    const actor = createTestActor(mockDiagramDynamicView)

    advanceToReady(actor, mockDiagramDynamicView)

    actor.send({
      type: 'update.view',
      view: mockSequenceDynamicView,
      source: 'external',
      xynodes: [],
      xyedges: [],
    })

    expect(actor.getSnapshot().context.dynamicViewVariant).toBe('sequence')

    actor.stop()
  })

  it('initializes dynamicViewVariant from the view variant on first load (sequence)', () => {
    const actor = createTestActor(mockSequenceDynamicView)

    // Machine initializes context.dynamicViewVariant from input.view.variant
    expect(actor.getSnapshot().context.dynamicViewVariant).toBe('sequence')

    actor.stop()
  })

  it('restores dynamicViewVariant to "sequence" when navigating back to a sequence view', () => {
    const actor = createTestActor(mockElementView)
    advanceToReady(actor, mockElementView)

    // First navigation to sequence view
    actor.send({
      type: 'update.view',
      view: mockSequenceDynamicView,
      source: 'external',
      xynodes: [],
      xyedges: [],
    })
    expect(actor.getSnapshot().context.dynamicViewVariant).toBe('sequence')

    // Navigate away to element view
    actor.send({
      type: 'update.view',
      view: mockElementView,
      source: 'external',
      xynodes: [],
      xyedges: [],
    })

    // Navigate back to sequence view — history restore path
    actor.send({
      type: 'update.view',
      view: mockSequenceDynamicView,
      source: 'external',
      xynodes: [],
      xyedges: [],
    })

    expect(actor.getSnapshot().context.dynamicViewVariant).toBe('sequence')

    actor.stop()
  })
})

describe('navigating state - focus from search', () => {
  const nodeId = scalar.NodeId('prod')
  const xynodes = [{ id: nodeId, type: 'deployment', position: { x: 0, y: 0 }, data: { id: nodeId } }] as any[]

  const showView = (actor: ReturnType<typeof createTestActor>, view: DiagramView) =>
    actor.send({ type: 'update.view', view, source: 'external', xynodes, xyedges: [] })

  function navigateWithFocus() {
    const actor = createTestActor(mockElementView)
    advanceToReady(actor, mockElementView)
    actor.send({ type: 'navigate.to', viewId: mockDiagramDynamicView.id, focusOnNode: nodeId })
    return actor
  }

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('focuses the node in the requested view', () => {
    const actor = navigateWithFocus()
    showView(actor, mockDiagramDynamicView)
    vi.advanceTimersByTime(300)
    expect(actor.getSnapshot().context.focusedNode).toBe(nodeId)
    actor.stop()
  })

  it('does not focus the node in another view', () => {
    const actor = navigateWithFocus()
    showView(actor, mockSequenceDynamicView)
    vi.advanceTimersByTime(300)
    expect(actor.getSnapshot().context.focusedNode).toBeNull()
    actor.stop()
  })

  it('cancels the focus when the view changes before it is applied', () => {
    const actor = navigateWithFocus()
    showView(actor, mockDiagramDynamicView)
    vi.advanceTimersByTime(100)
    showView(actor, mockSequenceDynamicView)
    vi.advanceTimersByTime(300)
    expect(actor.getSnapshot().context.focusedNode).toBeNull()
    actor.stop()
  })

  it('keeps the next focus when the timer of the search focus ends', () => {
    const actor = navigateWithFocus()
    showView(actor, mockDiagramDynamicView)
    vi.advanceTimersByTime(2000)
    actor.send({ type: 'focus.node', nodeId })
    vi.advanceTimersByTime(5000)
    expect(actor.getSnapshot().context.focusedNode).toBe(nodeId)
    actor.stop()
  })

  it('restarts the timer when the search focuses another node', () => {
    const actor = navigateWithFocus()
    showView(actor, mockDiagramDynamicView)
    vi.advanceTimersByTime(2000)
    actor.send({ type: 'focus.node', nodeId, autoUnfocus: true })
    vi.advanceTimersByTime(2000)
    expect(actor.getSnapshot().context.focusedNode).toBe(nodeId)
    vi.advanceTimersByTime(2000)
    expect(actor.getSnapshot().context.focusedNode).toBeNull()
    actor.stop()
  })
})
