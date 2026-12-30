import type {
  DiagramEdge,
  DiagramNode,
  DiagramView,
  LayoutedDeploymentView,
  LayoutedDynamicView,
  LayoutedElementView,
  StepPath,
} from '@likec4/core/types'
import type { Edge, Node, ReactFlowInstance, ReactFlowState } from '@xyflow/react'
import type { Viewport } from '@xyflow/system'
import type { Mock } from 'vitest'
import type { Actor, AnyActorLogic, AnyEventObject, CallbackActorLogic, EventObject } from 'xstate'
import type { Types } from '../../types'
import type { DiagramMachineLogic, DiagramMachineSnapshot } from '../machine'
import type { Context, Input } from '../machine.setup'
import { scalar } from '@likec4/core/types'
import { test as _test, vi } from 'vitest'
import { createActor, fromCallback } from 'xstate'
import { type EnabledFeatures, DefaultFeatures } from '../../../context/DiagramFeatures'
import { overlaysActorLogic } from '../../../overlays/overlaysActor'
import { DiagramApi } from '../diagram-api'
import { diagramMachine } from '../machine'

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

/**
 * Default bounds of the views built here, and default size of the mock canvas.
 */
export const defaultBounds = { x: 0, y: 0, width: 800, height: 600 }

/**
 * A leaf node of a logical element (`modelRef` equals the node id).
 * Absolute position and size default to `0, 0` and `200 x 100`.
 */
export function viewNode(id: string, overrides: Partial<DiagramNode> = {}): DiagramNode {
  return {
    id: scalar.NodeId(id),
    modelRef: scalar.Fqn(id),
    kind: 'component',
    title: id,
    description: null,
    technology: null,
    color: 'primary',
    shape: 'rectangle',
    style: {},
    tags: [],
    parent: null,
    children: [],
    inEdges: [],
    outEdges: [],
    level: 0,
    x: 0,
    y: 0,
    width: 200,
    height: 100,
    labelBBox: { x: 0, y: 0, width: 100, height: 24 },
    ...overrides,
  }
}

/**
 * A leaf node of a deployment element (`deploymentRef` equals the node id, no `modelRef`).
 */
export function deploymentNode(id: string, overrides: Partial<DiagramNode> = {}): DiagramNode {
  const { modelRef: _, ...node } = viewNode(id, { kind: 'environment' })
  return {
    ...node,
    deploymentRef: scalar.DeploymentFqn(id),
    ...overrides,
  }
}

/**
 * An edge between two nodes, as the layouter leaves it.
 * The id defaults to `source->target`.
 */
export function viewEdge(source: string, target: string, overrides: Partial<DiagramEdge> = {}): DiagramEdge {
  return {
    id: scalar.EdgeId(`${source}->${target}`),
    parent: null,
    source: scalar.NodeId(source),
    target: scalar.NodeId(target),
    label: null,
    relations: [],
    color: 'gray',
    line: 'dashed',
    points: [[0, 0], [100, 100]],
    ...overrides,
  }
}

/**
 * Id of the step with the given number: `stepId(1)` is `step-01`.
 */
export function stepId(stepnum: number): StepPath {
  return scalar.StepPath(stepnum)
}

/**
 * A step of a dynamic view, from `source-node` to `target-node` unless overridden.
 */
export function viewStep(stepnum: number, overrides: Partial<DiagramEdge> = {}): DiagramEdge {
  return viewEdge('source-node', 'target-node', {
    id: stepId(stepnum),
    label: `step ${stepnum}`,
    color: 'primary',
    ...overrides,
  })
}

/**
 * A layouted element view, empty unless overridden.
 */
export function elementView(overrides: Partial<LayoutedElementView> = {}): LayoutedElementView {
  return {
    _type: 'element',
    _stage: 'layouted',
    id: scalar.ViewId('element-view'),
    title: 'Element View',
    description: null,
    tags: null,
    links: null,
    hash: 'element-view-hash',
    autoLayout: { direction: 'TB' },
    nodes: [],
    edges: [],
    bounds: defaultBounds,
    ...overrides,
  }
}

/**
 * A layouted deployment view, empty unless overridden.
 */
export function deploymentView(overrides: Partial<LayoutedDeploymentView> = {}): LayoutedDeploymentView {
  return {
    _type: 'deployment',
    _stage: 'layouted',
    id: scalar.ViewId('deployment-view'),
    title: 'Deployment View',
    description: null,
    tags: null,
    links: null,
    hash: 'deployment-view-hash',
    autoLayout: { direction: 'TB' },
    nodes: [],
    edges: [],
    bounds: defaultBounds,
    ...overrides,
  }
}

export interface DynamicViewOptions extends Partial<LayoutedDynamicView> {
  /**
   * Number of steps from `source-node` to `target-node`, ignored when `edges` are given.
   * @default 2
   */
  steps?: number
}

/**
 * A layouted dynamic view, `diagram` variant unless overridden.
 *
 * Has two nodes, `source-node` at `x: 0` and `target-node` at `x: 400` (both `200 x 100`),
 * and {@link DynamicViewOptions.steps} steps between them (`step-01`, `step-02`, ...).
 */
export function dynamicView({ steps = 2, ...overrides }: DynamicViewOptions = {}): LayoutedDynamicView {
  return {
    _type: 'dynamic',
    _stage: 'layouted',
    id: scalar.ViewId('dynamic-view'),
    title: 'Dynamic View',
    description: null,
    tags: null,
    links: null,
    hash: 'dynamic-view-hash',
    autoLayout: { direction: 'LR' },
    nodes: [
      viewNode('source-node'),
      viewNode('target-node', { x: 400 }),
    ],
    edges: Array.from({ length: steps }, (_, i) => viewStep(i + 1)),
    bounds: defaultBounds,
    variant: 'diagram',
    flow: [],
    sequenceLayout: {
      actors: [],
      compounds: [],
      subflows: [],
      steps: [],
      bounds: defaultBounds,
    },
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// Canvas
// ---------------------------------------------------------------------------

/**
 * Same shape as `XYStoreApi`, generic so the overlays (relationships browser...) can use it too.
 */
export interface MockXYStore<N extends Node = Types.AnyNode, E extends Edge = Types.AnyEdge> {
  getState: () => ReactFlowState<N, E>
  setState: (
    state: Partial<ReactFlowState<N, E>> | ((state: ReactFlowState<N, E>) => Partial<ReactFlowState<N, E>>),
  ) => void
  subscribe: (listener: (state: ReactFlowState<N, E>, prevState: ReactFlowState<N, E>) => void) => () => void
}

/**
 * Box of a node, in absolute coordinates (a {@link DiagramNode} is one).
 */
export interface MockCanvasNode {
  id: string
  x: number
  y: number
  width: number
  height: number
  parent?: string | null
}

export interface MockCanvasOptions {
  /**
   * @default defaultBounds.width
   */
  width?: number
  /**
   * @default defaultBounds.height
   */
  height?: number
  /**
   * Initial viewport
   * @default { x: 0, y: 0, zoom: 1 }
   */
  viewport?: Viewport
  /**
   * Nodes in the `nodeLookup` of the store
   */
  nodes?: ReadonlyArray<MockCanvasNode>
  /**
   * Ids of selected nodes
   */
  selected?: ReadonlyArray<string>
}

type SetViewportFn = (viewport: Viewport, options?: unknown) => Promise<boolean>
type SetCenterFn = (x: number, y: number, options?: unknown) => Promise<boolean>
type FitViewFn = (options?: unknown) => Promise<boolean>

/**
 * Called when a programmatic move ends, like `onMoveEnd` of xyflow with a `null` event
 */
export type MockCanvasMoveEndListener = (viewport: Viewport) => void

/**
 * The canvas as the machine sees it: the xyflow instance and store.
 *
 * Both are partial stubs, they implement only what the machine calls.
 * Viewport moves are recorded by the spies, and change {@link MockCanvas.viewport}.
 */
export interface MockCanvas<N extends Node = Types.AnyNode, E extends Edge = Types.AnyEdge> {
  instance: ReactFlowInstance<N, E>
  xystore: MockXYStore<N, E>
  /**
   * Current viewport, changed by `setViewport`
   */
  readonly viewport: Viewport
  /**
   * `panZoom.setViewport` of the store, the machine moves the viewport with it
   */
  setViewport: Mock<SetViewportFn>
  /**
   * `setViewport` of the instance
   */
  instanceSetViewport: Mock<SetViewportFn>
  setCenter: Mock<SetCenterFn>
  fitView: Mock<FitViewFn>
  /**
   * Called as xyflow calls `onMoveEnd` after a programmatic move (the spies above):
   * only when the viewport changed, right away without `duration`, after `duration` ms (timers) with it.
   * {@link TestDiagram.attachCanvas} sets it to send `xyflow.viewportMoved` with `manually: false`,
   * {@link TestDiagram.detachCanvas} clears it.
   */
  onMoveEnd: MockCanvasMoveEndListener | null
  /**
   * Moves the viewport as the user does (pan or zoom), the spies record nothing
   * and {@link MockCanvas.onMoveEnd} is not called.
   * To tell the machine, use {@link TestDiagram.moveViewport} instead.
   */
  moveByUser(viewport: Viewport): void
  /**
   * Replaces the nodes in the `nodeLookup` of the store
   */
  setNodes(nodes: ReadonlyArray<MockCanvasNode>, selected?: ReadonlyArray<string>): void
}

/**
 * Creates a {@link MockCanvas}.
 *
 * Generic over the xyflow node and edge types: the defaults are the diagram ones,
 * an overlay passes its own, e.g. `mockCanvas<RelationshipsBrowserTypes.AnyNode, RelationshipsBrowserTypes.Edge>()`.
 */
export function mockCanvas<N extends Node = Types.AnyNode, E extends Edge = Types.AnyEdge>(
  options: MockCanvasOptions = {},
): MockCanvas<N, E> {
  const width = options.width ?? defaultBounds.width
  const height = options.height ?? defaultBounds.height
  let viewport: Viewport = options.viewport ?? { x: 0, y: 0, zoom: 1 }
  let nodeLookup = new Map<string, unknown>()
  let onMoveEnd: MockCanvasMoveEndListener | null = null

  // Same as xyflow: `onMoveEnd` only when the viewport changed, at the end of the animation
  const moveTo = (next: Viewport, options?: unknown) => {
    const changed = next.x !== viewport.x || next.y !== viewport.y || next.zoom !== viewport.zoom
    viewport = { ...next }
    const listener = onMoveEnd
    if (changed && listener) {
      const moved = { ...viewport }
      const duration = animationDuration(options)
      if (duration > 0) {
        setTimeout(() => listener(moved), duration)
      } else {
        listener(moved)
      }
    }
    return Promise.resolve(true)
  }
  const setViewport = vi.fn<SetViewportFn>((next: Viewport, options?: unknown) => moveTo(next, options))
  const instanceSetViewport = vi.fn<SetViewportFn>((next: Viewport, options?: unknown) => moveTo(next, options))
  const setCenter = vi.fn<SetCenterFn>((x: number, y: number, options?: unknown) =>
    moveTo(
      {
        x: width / 2 - x * viewport.zoom,
        y: height / 2 - y * viewport.zoom,
        zoom: viewport.zoom,
      },
      options,
    )
  )
  const fitView = vi.fn<FitViewFn>((_options?: unknown) => Promise.resolve(true))

  const setNodes = (nodes: ReadonlyArray<MockCanvasNode>, selected: ReadonlyArray<string> = []) => {
    const byId = new Map(nodes.map(n => [n.id, n]))
    nodeLookup = new Map(nodes.map(node => {
      const parent = node.parent ? byId.get(node.parent) : undefined
      const position = parent ? { x: node.x - parent.x, y: node.y - parent.y } : { x: node.x, y: node.y }
      return [node.id, {
        id: node.id,
        ...(parent && { parentId: parent.id }),
        position,
        selected: selected.includes(node.id),
        data: node,
        width: node.width,
        height: node.height,
        measured: { width: node.width, height: node.height },
        internals: { positionAbsolute: { x: node.x, y: node.y }, z: 0 },
      }]
    }))
  }
  setNodes(options.nodes ?? [], options.selected)

  // Partial stubs: only what the machine reads
  const xystore = {
    getState: () => ({
      width,
      height,
      transform: [viewport.x, viewport.y, viewport.zoom],
      panZoom: { setViewport },
      panBy: () => Promise.resolve(false),
      resetSelectedElements: () => {},
      nodeOrigin: [0, 0],
      nodeLookup,
      edgeLookup: new Map(),
      parentLookup: new Map(),
    }),
    setState: () => {},
    subscribe: () => () => {},
  } as unknown as MockXYStore<N, E>

  const instance = {
    getViewport: () => ({ ...viewport }),
    setViewport: instanceSetViewport,
    getZoom: () => viewport.zoom,
    setCenter,
    fitView,
    getInternalNode: (id: string) => nodeLookup.get(id),
    flowToScreenPosition: (pt: { x: number; y: number }) => pt,
  } as unknown as ReactFlowInstance<N, E>

  return {
    instance,
    xystore,
    get viewport() {
      return viewport
    },
    setViewport,
    instanceSetViewport,
    setCenter,
    fitView,
    get onMoveEnd() {
      return onMoveEnd
    },
    set onMoveEnd(listener) {
      onMoveEnd = listener
    },
    moveByUser: next => {
      viewport = { ...next }
    },
    setNodes,
  }
}

function animationDuration(options: unknown): number {
  if (typeof options === 'object' && options !== null && 'duration' in options) {
    return typeof options.duration === 'number' ? options.duration : 0
  }
  return 0
}

// ---------------------------------------------------------------------------
// Actors
// ---------------------------------------------------------------------------

export interface StubActor<TEvent extends EventObject = AnyEventObject> {
  /**
   * Logic to pass in {@link CreateDiagramOptions.actors}
   */
  logic: CallbackActorLogic<TEvent>
  /**
   * Events the stub received, in order
   */
  events: TEvent[]
}

/**
 * A child actor stand-in, that does nothing but record the events it receives.
 *
 * @example
 * ```ts
 * const overlays = stubActor<OverlayActorEvent>()
 * createDiagram({ actors: { overlays: overlays.logic } })
 * expect(overlays.events).toContainEqual(...)
 * ```
 */
export function stubActor<TEvent extends EventObject = AnyEventObject>(): StubActor<TEvent> {
  const events: TEvent[] = []
  const logic = fromCallback<TEvent>(({ receive }) => {
    receive(event => {
      events.push(event)
    })
  })
  return { logic, events }
}

const noop = () => fromCallback(() => () => {})

/**
 * Children of the diagram machine, that can be replaced with {@link CreateDiagramOptions.actors}
 */
export type DiagramChildActor = 'hotkey' | 'overlays' | 'search' | 'mediaPrint' | 'editor' | 'navigationPanel'

/**
 * Stand-ins used unless overridden: actors that listen to `window` or `document` do nothing,
 * the editor (it talks to the editor port) does nothing,
 * the overlays are the real ones, without hotkeys.
 */
function defaultActors(): Partial<Record<DiagramChildActor, AnyActorLogic>> {
  return {
    hotkey: noop(),
    mediaPrint: noop(),
    editor: noop(),
    overlays: overlaysActorLogic.provide({
      actors: {
        hotkey: noop(),
      },
    }),
  }
}

// ---------------------------------------------------------------------------
// Diagram
// ---------------------------------------------------------------------------

export interface CreateDiagramOptions {
  /**
   * @default elementView()
   */
  view?: DiagramView
  /**
   * Merged over {@link DefaultFeatures}
   */
  features?: Partial<EnabledFeatures>
  /**
   * Other machine inputs
   */
  input?: Partial<Omit<Input, 'view' | 'features'>>
  /**
   * The canvas to attach.
   * Options create one (its nodes default to the view nodes).
   * `false` only starts the actor: no `canvas.attach` and no `update.view` are sent.
   * @default mockCanvas({ nodes: view.nodes })
   */
  canvas?: MockCanvas | MockCanvasOptions | false
  /**
   * Replaces the children logic, over the defaults (see {@link stubActor})
   */
  actors?: Partial<Record<DiagramChildActor, AnyActorLogic>>
  /**
   * Overrides of the guards a host may provide
   */
  guards?: NonNullable<Parameters<DiagramMachineLogic['provide']>[0]['guards']>
}

/**
 * The diagram actor of a test and helpers to drive it.
 * Helpers send events only, the spec asserts the states it expects.
 */
export interface TestDiagram {
  actor: Actor<DiagramMachineLogic>
  api: DiagramApi
  /**
   * The canvas attached last (kept after `detachCanvas`), `null` if none was attached
   */
  readonly canvas: MockCanvas | null
  readonly snapshot: DiagramMachineSnapshot
  readonly context: Context
  send: Actor<DiagramMachineLogic>['send']
  /**
   * Sends `canvas.attach`, as the canvas does when it mounts.
   * From then on, programmatic moves of the canvas send `xyflow.viewportMoved` with `manually: false`
   * (see {@link MockCanvas.onMoveEnd}), until it is detached or another canvas is attached.
   * @returns the attached canvas (a new one, with the nodes of the current view, unless given)
   */
  attachCanvas(canvas?: MockCanvas | MockCanvasOptions): MockCanvas
  /**
   * Sends `canvas.detach`, as the canvas does when it unmounts.
   * The canvas stops reporting its moves.
   */
  detachCanvas(): void
  /**
   * Sends `update.view` without xyflow data (the machine converts the view),
   * and puts the view nodes in the attached canvas.
   */
  updateView(view: DiagramView): void
  /**
   * Moves the viewport as the user does: the attached canvas moves (its spies record nothing),
   * then `xyflow.viewportMoved` is sent with `manually: true`
   */
  moveViewport(viewport: Viewport): void
  /**
   * Sends `update.features`, merged over the current features
   */
  setFeatures(features: Partial<EnabledFeatures>): void
}

function isMockCanvas(value: MockCanvas | MockCanvasOptions): value is MockCanvas {
  return 'xystore' in value
}

/**
 * Creates and starts the diagram actor, then (unless `canvas: false`) sends `canvas.attach`
 * and `update.view`, which is what the canvas does when it mounts.
 * The actor is stopped by the test fixture.
 */
export function createTestDiagram(options: CreateDiagramOptions = {}): TestDiagram {
  const view = options.view ?? elementView()
  const actors = { ...defaultActors(), ...options.actors }
  const actor = createActor(
    // Stand-ins are not the exact logic types of the machine
    diagramMachine.provide(
      {
        actors,
        ...(options.guards && { guards: options.guards }),
      } as Parameters<DiagramMachineLogic['provide']>[0],
    ),
    {
      systemId: 'diagram',
      input: {
        zoomable: true,
        pannable: true,
        nodesDraggable: false,
        nodesSelectable: false,
        fitViewPadding: {},
        where: null,
        ...options.input,
        view,
        features: { ...DefaultFeatures, ...options.features },
      },
    },
  )
  actor.start()

  let canvas: MockCanvas | null = null

  const diagram: TestDiagram = {
    actor,
    api: DiagramApi.withActor(actor),
    get canvas() {
      return canvas
    },
    get snapshot() {
      return actor.getSnapshot()
    },
    get context() {
      return actor.getSnapshot().context
    },
    send: event => actor.send(event),
    attachCanvas: (next = {}) => {
      if (canvas) {
        canvas.onMoveEnd = null
      }
      canvas = isMockCanvas(next) ? next : mockCanvas({ nodes: actor.getSnapshot().context.view.nodes, ...next })
      canvas.onMoveEnd = viewport => {
        if (actor.getSnapshot().status === 'active') {
          actor.send({ type: 'xyflow.viewportMoved', manually: false, viewport })
        }
      }
      actor.send({ type: 'canvas.attach', instance: canvas.instance, xystore: canvas.xystore })
      return canvas
    },
    detachCanvas: () => {
      if (canvas) {
        canvas.onMoveEnd = null
      }
      actor.send({ type: 'canvas.detach' })
    },
    updateView: next => {
      canvas?.setNodes(next.nodes)
      actor.send({ type: 'update.view', view: next, source: 'external' })
    },
    moveViewport: viewport => {
      canvas?.moveByUser(viewport)
      actor.send({ type: 'xyflow.viewportMoved', manually: true, viewport })
    },
    setFeatures: features => {
      actor.send({ type: 'update.features', features: { ...actor.getSnapshot().context.features, ...features } })
    },
  }

  if (options.canvas !== false) {
    diagram.attachCanvas(options.canvas)
    diagram.updateView(view)
  }
  return diagram
}

// ---------------------------------------------------------------------------
// Test API
// ---------------------------------------------------------------------------

/**
 * Test API with the diagram machine fixtures:
 *
 * - `useFakeTimers` (option, `true`): `vi.useFakeTimers()` before each test, real timers after.
 *   Turn off with `test.override('useFakeTimers', false)` in a `describe`.
 * - `createDiagram(options)`: {@link createTestDiagram}, the actors are stopped after the test.
 *
 * @example
 * ```ts
 * import { dynamicView, it, stepId } from './__tests__/fixtures'
 *
 * // `expect` from the test context: lint knows it runs inside a test
 * it('starts the walkthrough', ({ createDiagram, expect }) => {
 *   const diagram = createDiagram({ view: dynamicView(), features: { enableDynamicViewWalkthrough: true } })
 *   diagram.send({ type: 'walkthrough.start', stepId: stepId(1) })
 *   expect(diagram.snapshot.matches({ ready: 'walkthrough' })).toBe(true)
 * })
 * ```
 */
export const test = _test
  .extend('useFakeTimers', true)
  .extend('fakeTimers', { auto: true }, ({ useFakeTimers }, { onCleanup }) => {
    if (useFakeTimers) {
      vi.useFakeTimers()
      onCleanup(() => {
        vi.useRealTimers()
      })
    }
    return useFakeTimers
  })
  // oxlint-disable-next-line no-empty-pattern -- vitest reads the fixture dependencies from the pattern
  .extend('createDiagram', ({}, { onCleanup }) => {
    const created: TestDiagram[] = []
    onCleanup(() => {
      for (const diagram of created) {
        diagram.actor.stop()
      }
    })
    return (options?: CreateDiagramOptions): TestDiagram => {
      const diagram = createTestDiagram(options)
      created.push(diagram)
      return diagram
    }
  })

/**
 * Same as {@link test}, the name lint recognizes as a test block
 */
export const it = test
