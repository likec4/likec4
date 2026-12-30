import type {
  DiagramEdge,
  DiagramNode,
  LayoutedDynamicView,
  LayoutedElementView,
  LayoutedViewDriftReason,
  LayoutType,
  NodeId,
} from '@likec4/core/types'
import type { Viewport } from '@xyflow/system'
import type { EditorCalls } from '../../editor/actor/setup'
import type { XYFlowInstance, XYStoreApi } from '../../hooks/useXYFlow'
import type { Types } from '../types'
import { scalar } from '@likec4/core/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createActor, fromCallback, fromPromise } from 'xstate'
import { type EnabledFeatures, DefaultFeatures } from '../../context/DiagramFeatures'
import { editorActorLogic } from '../../editor/actor/machine'
import { diagramMachine } from './machine'
import { deriveToggledFeatures, isComparingLayouts } from './machine.setup'

type Drifts = readonly [LayoutedViewDriftReason, ...LayoutedViewDriftReason[]]

const mockView = ({
  id = 'view',
  layout = 'manual',
  drifts = ['nodes-added'],
}: {
  id?: string
  layout?: LayoutType
  drifts?: Drifts | null
} = {}) =>
  ({
    _type: 'element',
    _stage: 'layouted',
    _layout: layout,
    id: scalar.ViewId(id),
    title: 'View',
    description: null,
    tags: null,
    links: null,
    hash: `hash-${id}-${layout}`,
    autoLayout: { direction: 'TB' },
    nodes: [],
    edges: [],
    bounds: { x: 0, y: 0, width: 800, height: 600 },
    drifts,
  }) satisfies LayoutedElementView

const mockDynamicView = {
  ...mockView(),
  _type: 'dynamic',
  variant: 'diagram',
  flow: [],
  sequenceLayout: {
    actors: [],
    compounds: [],
    subflows: [],
    steps: [],
    bounds: { x: 0, y: 0, width: 800, height: 600 },
  },
} satisfies LayoutedDynamicView

// XYStore and XYFlow are intentional partial stubs:
// only the methods the machine actually calls are implemented
const mockXYStore = (selectedNodeIds: string[], view: LayoutedElementView | LayoutedDynamicView) =>
  ({
    getState: () => ({
      width: 800,
      height: 600,
      transform: [0, 0, 1] as [number, number, number],
      panZoom: undefined,
      panBy: async () => false,
      resetSelectedElements: () => {},
      nodeOrigin: [0, 0] as [number, number],
      nodeLookup: new Map([...new Set([...selectedNodeIds, ...view.nodes.map(n => n.id)])].map(id => {
        const node = view.nodes.find(n => n.id === id)
        return [id, {
          id,
          selected: selectedNodeIds.includes(id),
          data: node ?? {},
          measured: { width: node?.width ?? 100, height: node?.height ?? 100 },
          internals: { positionAbsolute: { x: node?.x ?? 0, y: node?.y ?? 0 } },
        }]
      })),
      parentLookup: new Map(),
    }),
    setState: () => {},
    subscribe: () => () => {},
  }) as unknown as XYStoreApi

const mockXYFlow = {
  getViewport: () => ({ x: 0, y: 0, zoom: 1 }),
  setViewport: () => Promise.resolve(true),
  getInternalNode: (_id: string) => undefined,
  flowToScreenPosition: (pt: { x: number; y: number }) => pt,
  fitView: async () => true,
} as unknown as XYFlowInstance

const features: EnabledFeatures = {
  ...DefaultFeatures,
  enableCompareWithLatest: true,
  enableEditor: true,
  enableReadOnly: false,
}

/**
 * Creates a test actor for the diagram machine, starts it and advances it to `ready`.
 * The actors touching the DOM are replaced with no-ops, so this runs in Node.js.
 */
function createTestActor(
  view: LayoutedElementView | LayoutedDynamicView = mockView(),
  selectedNodeIds: string[] = [],
  editorLogic = editorActorLogic,
) {
  const actor = createActor(
    diagramMachine.provide({
      actors: {
        editor: editorLogic,
        mediaPrint: fromCallback(() => () => {}),
        hotkey: fromCallback(() => () => {}),
      },
    }),
    {
      systemId: 'diagram',
      input: {
        view,
        zoomable: true,
        pannable: true,
        nodesDraggable: false,
        nodesSelectable: false,
        fitViewPadding: {},
        where: null,
        features,
      },
    },
  )
  const layoutTypeChanges: LayoutType[] = []
  actor.on('onLayoutTypeChange', ({ layoutType }) => {
    layoutTypeChanges.push(layoutType)
  })
  actor.start()
  actor.send({ type: 'canvas.attach', instance: mockXYFlow, xystore: mockXYStore(selectedNodeIds, view) })
  actor.send({ type: 'update.view', view, source: 'external', xynodes: [], xyedges: [] })
  // Editing is allowed, unless forced by the diagram state
  actor.send({ type: 'toggle.feature', feature: 'ReadOnly', forceValue: false })
  return { actor, layoutTypeChanges }
}

/**
 * Simulates the consumer, that applies the layout type change
 */
function switchLayout(actor: ReturnType<typeof createTestActor>['actor'], layout: LayoutType) {
  actor.send({ type: 'emit.onLayoutTypeChange', layoutType: layout })
  actor.send({ type: 'update.view', view: mockView({ layout }), xynodes: [], xyedges: [] })
}

const isComparing = (actor: ReturnType<typeof createTestActor>['actor']) => isComparingLayouts(actor.getSnapshot())

describe('ready.comparing', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('enters comparing on compare.start, if view has drifts', () => {
    const { actor } = createTestActor()

    actor.send({ type: 'compare.start' })

    expect(actor.getSnapshot().matches({ ready: 'comparing' })).toBe(true)
    expect(isComparing(actor)).toBe(true)
    actor.stop()
  })

  it('emits comparingStarted and comparingStopped, not for a canvas detach and its return', () => {
    const view = mockView()
    const { actor } = createTestActor(view)
    const emitted: string[] = []
    actor.on('comparingStarted', () => emitted.push('started'))
    actor.on('comparingStopped', () => emitted.push('stopped'))

    actor.send({ type: 'compare.start' })
    actor.send({ type: 'canvas.detach' })
    actor.send({ type: 'canvas.attach', instance: mockXYFlow, xystore: mockXYStore([], view) })
    expect(isComparing(actor)).toBe(true)
    expect(emitted).toEqual(['started'])

    actor.send({ type: 'compare.end' })
    expect(emitted).toEqual(['started', 'stopped'])
    actor.stop()
  })

  it('ignores compare.start, if view has no drifts', () => {
    const { actor } = createTestActor(mockView({ drifts: null }))

    actor.send({ type: 'compare.start' })

    expect(actor.getSnapshot().matches({ ready: 'idle' })).toBe(true)
    expect(isComparing(actor)).toBe(false)
    actor.stop()
  })

  it('ignores compare.start, if feature is disabled', () => {
    const { actor } = createTestActor()
    actor.send({ type: 'update.features', features: { ...features, enableCompareWithLatest: false } })

    actor.send({ type: 'compare.start' })

    expect(isComparing(actor)).toBe(false)
    actor.stop()
  })

  it('leaves comparing on compare.end, without layout change in manual layout', () => {
    const { actor, layoutTypeChanges } = createTestActor()
    actor.send({ type: 'compare.start' })

    actor.send({ type: 'compare.end' })

    expect(actor.getSnapshot().matches({ ready: 'idle' })).toBe(true)
    expect(layoutTypeChanges).toEqual([])
    actor.stop()
  })

  it('switches back to manual layout on compare.end in auto layout', () => {
    const { actor, layoutTypeChanges } = createTestActor()
    actor.send({ type: 'compare.start' })
    switchLayout(actor, 'auto')
    expect(isComparing(actor)).toBe(true)

    actor.send({ type: 'compare.end' })

    expect(isComparing(actor)).toBe(false)
    expect(layoutTypeChanges).toEqual(['auto', 'manual'])
    expect(actor.getSnapshot().context.viewportOnAutoLayout).toBeNull()
    expect(actor.getSnapshot().context.viewportOnManualLayout).toBeNull()
    actor.stop()
  })

  it('remembers viewport of the manual layout, when switching to auto', () => {
    const { actor } = createTestActor()
    actor.send({ type: 'compare.start' })

    actor.send({ type: 'emit.onLayoutTypeChange', layoutType: 'auto' })

    expect(actor.getSnapshot().context.viewportOnManualLayout).toEqual(actor.getSnapshot().context.viewport)
    expect(actor.getSnapshot().context.viewportOnAutoLayout).toBeNull()
    actor.stop()
  })

  it('remembers viewport of the auto layout, when switching to manual', () => {
    const { actor, layoutTypeChanges } = createTestActor()
    actor.send({ type: 'compare.start' })
    switchLayout(actor, 'auto')

    actor.send({ type: 'emit.onLayoutTypeChange', layoutType: 'manual' })

    expect(actor.getSnapshot().context.viewportOnAutoLayout).toEqual(actor.getSnapshot().context.viewport)
    expect(layoutTypeChanges).toEqual(['auto', 'manual'])
    actor.stop()
  })

  it('does not remember layout viewports when switching outside of comparing', () => {
    const { actor, layoutTypeChanges } = createTestActor()

    switchLayout(actor, 'auto')
    switchLayout(actor, 'manual')

    expect(isComparing(actor)).toBe(false)
    expect(actor.getSnapshot().context.viewportOnManualLayout).toBeNull()
    expect(actor.getSnapshot().context.viewportOnAutoLayout).toBeNull()
    expect(layoutTypeChanges).toEqual(['auto', 'manual'])
    actor.stop()
  })

  describe('keeps the selected node in place, when switching the layout', () => {
    const node = (id: string, x: number, y: number, parent: string | null = null) => ({
      id: scalar.NodeId(id),
      modelRef: scalar.Fqn(id),
      parent: parent ? scalar.NodeId(parent) : null,
      children: [] as NodeId[],
      inEdges: [],
      outEdges: [],
      x,
      y,
      width: 100,
      height: 100,
      labelBBox: { x: 0, y: 0, width: 100, height: 24 },
      kind: 'component',
      title: id,
      description: null,
      technology: null,
      color: 'primary',
      shape: 'rectangle',
      style: {},
      level: 0,
      tags: [],
    } satisfies DiagramNode)

    const edge = (source: string, target: string) => ({
      id: scalar.EdgeId(`${source}:${target}`),
      source: scalar.NodeId(source),
      target: scalar.NodeId(target),
      parent: null,
      relations: [],
      label: null,
      color: 'gray',
      line: 'dashed',
      points: [[0, 0], [10, 10], [20, 20], [30, 30]],
    } satisfies DiagramEdge)

    const setup = (manual: DiagramNode[], auto: DiagramNode[], manualEdges: DiagramEdge[] = []) => {
      const views = {
        manual: { ...mockView(), nodes: manual, edges: manualEdges },
        auto: { ...mockView({ layout: 'auto' }), nodes: auto },
      }
      const { actor } = createTestActor(views.manual)
      const transform: [number, number, number] = [30, 40, 2]
      const setViewport = vi.fn<(viewport: Viewport) => Promise<boolean>>(async viewport => {
        transform.splice(0, 3, viewport.x, viewport.y, viewport.zoom)
        return true
      })
      const xystore = mockXYStore([], views.manual)
      const state = { ...xystore.getState(), transform, width: 1000, height: 800, panZoom: { setViewport } }
      actor.send({ type: 'canvas.detach' })
      actor.send({
        type: 'canvas.attach',
        instance: mockXYFlow,
        xystore: { ...xystore, getState: () => state } as unknown as XYStoreApi,
      })
      actor.send({ type: 'update.view', view: views.manual })
      actor.send({ type: 'compare.start' })
      vi.advanceTimersByTime(2000)
      transform.splice(0, 3, 30, 40, 2)
      setViewport.mockClear()
      return {
        actor,
        transform,
        setViewport,
        switchTo: (layout: LayoutType) => {
          actor.send({ type: 'emit.onLayoutTypeChange', layoutType: layout })
          actor.send({ type: 'update.view', view: views[layout] })
          vi.advanceTimersByTime(2000)
        },
      }
    }

    it('moves the viewport by the shift of the node, and back', () => {
      const { actor, setViewport, switchTo } = setup([node('a', 0, 0)], [node('a', 50, -20)])
      actor.send({ type: 'xyflow.select', nodes: [scalar.NodeId('a')] })

      switchTo('auto')
      expect(setViewport.mock.calls.map(([v]) => v)).toEqual([{ x: -70, y: 80, zoom: 2 }])

      switchTo('manual')
      expect(setViewport.mock.lastCall?.[0]).toEqual({ x: 30, y: 40, zoom: 2 })
      actor.stop()
    })

    it('keeps the selection of a node that got children', () => {
      const compound = { ...node('a', 0, 0), width: 300, height: 300, children: [scalar.NodeId('a.b')] }
      const { actor, setViewport, switchTo } = setup([node('a', 0, 0)], [compound, node('a.b', 50, 50, 'a')])
      actor.send({ type: 'xyflow.select', nodes: [scalar.NodeId('a')] })

      switchTo('auto')

      // by the center: it moved by 100
      expect(setViewport.mock.lastCall?.[0]).toEqual({ x: -170, y: -160, zoom: 2 })
      expect(actor.getSnapshot().context.nodeSelectionOrder).toEqual(['a'])
      expect(actor.getSnapshot().context.xynodes.filter(n => n.selected).map(n => n.id)).toEqual(['a'])
      actor.stop()
    })

    it.each([
      { end: 'the source', auto: [node('a', 50, -20), node('b', 0, 500)], expected: { x: -70, y: 80, zoom: 2 } },
      { end: 'the target, if the source is gone', auto: [node('b', 0, 210)], expected: { x: 30, y: 20, zoom: 2 } },
    ])('keeps $end of the selected edge, without selecting it', ({ auto, expected }) => {
      const { actor, setViewport, switchTo } = setup([node('a', 0, 0), node('b', 0, 200)], auto, [edge('a', 'b')])
      actor.send({ type: 'xyflow.select', edges: [scalar.EdgeId('a:b')] })

      switchTo('auto')

      expect(setViewport.mock.calls.map(([v]) => v)).toEqual([expected])
      expect(actor.getSnapshot().context.xynodes.some(n => n.selected)).toBe(false)
      actor.stop()
    })

    describe('zoom', () => {
      const wide = { ...node('a', 0, 0), width: 1500, height: 400 }
      const narrow = { ...node('a', 300, 300), width: 600, height: 400 }

      it('fits the node in both layouts, if the viewport was fitted to it', () => {
        const { actor, transform, setViewport, switchTo } = setup([wide], [narrow])
        actor.send({ type: 'xyflow.select', nodes: [scalar.NodeId('a')] })
        actor.send({ type: 'update.features', features: { ...features, enableFitView: true } })
        actor.send({ type: 'xyflow.fitDiagram', bounds: { x: 0, y: 0, width: 1500, height: 400 }, duration: 0 })
        const fittedToWide = [...transform]
        expect(fittedToWide[2]).toBeLessThan(0.7)
        setViewport.mockClear()

        switchTo('auto')
        expect(setViewport.mock.lastCall?.[0]).toEqual({ x: -100, y: -100, zoom: 1 })

        switchTo('manual')
        expect(transform).toEqual(fittedToWide)
        actor.stop()
      })

      it('fits the node, if it outgrew the canvas', () => {
        const { actor, transform, switchTo } = setup([wide], [narrow])
        switchTo('auto')
        actor.send({ type: 'xyflow.select', nodes: [scalar.NodeId('a')] })
        transform.splice(0, 3, -200, -200, 1)

        switchTo('manual')

        expect(transform[2]).toBeLessThan(0.7)
        actor.stop()
      })

      it('is kept, if the user zoomed', () => {
        const { actor, transform, switchTo } = setup([wide], [narrow])
        actor.send({ type: 'xyflow.select', nodes: [scalar.NodeId('a')] })
        transform.splice(0, 3, 100, 100, 0.5)

        switchTo('auto')

        // the center of the node stays at (475, 200)
        expect(transform).toEqual([175, -50, 0.5])
        actor.stop()
      })
    })

    it('stays at the node it is brought to right after the switch, not fitted to the whole view', () => {
      const { actor, transform, setViewport } = setup([node('a', 0, 0)], [node('a', 0, 0)])
      actor.send({ type: 'update.features', features: { ...features, enableFitView: true } })

      actor.send({ type: 'emit.onLayoutTypeChange', layoutType: 'auto' })
      actor.send({ type: 'update.view', view: { ...mockView({ layout: 'auto' }), nodes: [node('a', 0, 0)] } })
      actor.send({ type: 'xyflow.centerViewport', nodeId: scalar.NodeId('a') })
      vi.advanceTimersByTime(2000)

      expect(setViewport).toHaveBeenCalledTimes(1)
      // the center of the node is (50, 50), of the canvas is (500, 400)
      const [x, y, zoom] = transform
      expect([50 * zoom + x, 50 * zoom + y]).toEqual([500, 400])
      actor.stop()
    })

    it('brings the selected node to the center, if it was off the screen', () => {
      const { actor, transform, setViewport, switchTo } = setup([node('a', 0, 0)], [node('a', 50, -20)])
      actor.send({ type: 'xyflow.select', nodes: [scalar.NodeId('a')] })
      transform.splice(0, 3, -5000, 0, 1)

      switchTo('auto')

      // the center of the node is (100, 30), of the canvas is (500, 400)
      expect(setViewport.mock.calls.map(([v]) => v)).toEqual([{ x: 400, y: 370, zoom: 1 }])
      actor.stop()
    })

    describe('if the next layout does not have the node', () => {
      it('keeps its nearest sibling, without selecting it', () => {
        const { actor, setViewport, switchTo } = setup(
          [node('a', 0, 0), node('near', 0, 150), node('far', 300, 150)],
          [node('near', 10, 150), node('far', 900, 900)],
        )
        actor.send({ type: 'xyflow.select', nodes: [scalar.NodeId('a')] })

        switchTo('auto')

        expect(setViewport.mock.calls.map(([v]) => v)).toEqual([{ x: 10, y: 40, zoom: 2 }])
        expect(actor.getSnapshot().context.nodeSelectionOrder).toEqual([])
        expect(actor.getSnapshot().context.xynodes.some(n => n.selected)).toBe(false)
        actor.stop()
      })

      it('keeps its parent, if there are no siblings', () => {
        const parent = { ...node('p', 0, 0), width: 300, height: 300, children: [scalar.NodeId('p.a')] }
        const { actor, setViewport, switchTo } = setup(
          [parent, node('p.a', 50, 50, 'p')],
          [{ ...node('p', 200, 0), width: 300, height: 300 }],
        )
        actor.send({ type: 'xyflow.select', nodes: [scalar.NodeId('p.a')] })

        switchTo('auto')

        expect(setViewport.mock.calls.map(([v]) => v)).toEqual([{ x: -370, y: 40, zoom: 2 }])
        actor.stop()
      })

      it('restores the viewport of the layout, if nothing around is in both', () => {
        const { actor, setViewport, switchTo } = setup([node('a', 0, 0), node('b', 0, 5000)], [node('b', 50, -20)])
        switchTo('auto')
        switchTo('manual')
        const remembered = actor.getSnapshot().context.viewportOnAutoLayout
        actor.send({ type: 'xyflow.select', nodes: [scalar.NodeId('a')] })
        setViewport.mockClear()

        switchTo('auto')

        expect(remembered).not.toBeNull()
        expect(setViewport.mock.calls.map(([v]) => v)).toEqual([{
          x: Math.round(remembered!.x),
          y: Math.round(remembered!.y),
          zoom: remembered!.zoom,
        }])
        actor.stop()
      })
    })
  })

  it('highlights a compound node with everything inside of it', () => {
    const { actor } = createTestActor()
    const xynode = (id: string, parentId?: string) =>
      ({ id, type: 'element', position: { x: 0, y: 0 }, data: { id }, ...(parentId && { parentId }) }) as Types.Node
    const xyedge = (source: string, target: string) =>
      ({ id: `${source}:${target}`, type: 'relationship', source, target, data: {} }) as Types.Edge
    actor.send({ type: 'compare.start' })
    actor.send({
      type: 'update.view',
      view: mockView(),
      xynodes: [xynode('a'), xynode('a.b', 'a'), xynode('a.b.c', 'a.b'), xynode('d')],
      xyedges: [xyedge('a.b.c', 'a.b'), xyedge('a.b.c', 'd')],
    })

    actor.send({ type: 'highlight.node', nodeId: scalar.NodeId('a') })

    const { xynodes, xyedges } = actor.getSnapshot().context
    const dimmed = (items: ReadonlyArray<Types.Node | Types.Edge>) => items.filter(i => i.data.dimmed).map(i => i.id)
    expect(dimmed(xynodes)).toEqual(['d'])
    expect(dimmed(xyedges)).toEqual(['a.b.c:d'])
    actor.stop()
  })

  it('leaves comparing automatically when drifts are gone', () => {
    const { actor } = createTestActor()
    actor.send({ type: 'compare.start' })

    actor.send({ type: 'update.view', view: mockView({ drifts: null }), xynodes: [], xyedges: [] })

    expect(actor.getSnapshot().matches({ ready: 'idle' })).toBe(true)
    actor.stop()
  })

  it('leaves comparing automatically when feature is disabled', () => {
    const { actor } = createTestActor()
    actor.send({ type: 'compare.start' })

    actor.send({ type: 'update.features', features: { ...features, enableCompareWithLatest: false } })

    expect(isComparing(actor)).toBe(false)
    actor.stop()
  })

  it('ignores walkthrough.start', () => {
    const { actor } = createTestActor(mockDynamicView)
    // walkthrough is available outside of comparing
    expect(actor.getSnapshot().can({ type: 'walkthrough.start' })).toBe(true)
    actor.send({ type: 'compare.start' })
    expect(actor.getSnapshot().can({ type: 'walkthrough.start' })).toBe(false)

    actor.send({ type: 'walkthrough.start' })

    expect(actor.getSnapshot().matches({ ready: 'comparing' })).toBe(true)
    actor.stop()
  })

  it('ignores focus.node', () => {
    const { actor } = createTestActor()
    actor.send({ type: 'compare.start' })

    actor.send({ type: 'focus.node', nodeId: scalar.NodeId('node'), autoUnfocus: true })

    expect(actor.getSnapshot().matches({ ready: 'comparing' })).toBe(true)
    actor.stop()
  })

  it('is readonly in auto layout, and editable in manual layout', () => {
    const { actor } = createTestActor(mockView(), ['first', 'second'])
    actor.send({ type: 'compare.start' })

    expect(deriveToggledFeatures(actor.getSnapshot()).enableReadOnly).toBe(false)
    expect(actor.getSnapshot().can({ type: 'layout.align', mode: 'Left' })).toBe(true)

    switchLayout(actor, 'auto')

    expect(deriveToggledFeatures(actor.getSnapshot()).enableReadOnly).toBe(true)
    expect(actor.getSnapshot().can({ type: 'layout.align', mode: 'Left' })).toBe(false)

    switchLayout(actor, 'manual')

    expect(deriveToggledFeatures(actor.getSnapshot()).enableReadOnly).toBe(false)
    expect(actor.getSnapshot().can({ type: 'layout.align', mode: 'Left' })).toBe(true)
    actor.stop()
  })

  it('resets the control points of an edge on a double click while editable', () => {
    const { actor } = createTestActor()
    const can = (controlPoints: Array<{ x: number; y: number }>) =>
      actor.getSnapshot().can({
        type: 'xyflow.edgeDoubleClick',
        edge: {
          id: 'edge',
          type: 'relationship',
          source: 'a',
          target: 'b',
          data: { id: scalar.EdgeId('edge'), controlPoints },
        } as unknown as Types.Edge,
      })
    expect(can([{ x: 1, y: 1 }])).toBe(true)
    // nothing to reset
    expect(can([])).toBe(false)

    actor.send({ type: 'compare.start' })
    expect(can([{ x: 1, y: 1 }])).toBe(true)
    expect(can([])).toBe(false)
    actor.stop()
  })

  it('auto layout outside of comparing does not force readonly', () => {
    const { actor } = createTestActor(mockView({ layout: 'auto' }), ['first', 'second'])

    expect(deriveToggledFeatures(actor.getSnapshot()).enableReadOnly).toBe(false)
    expect(actor.getSnapshot().can({ type: 'layout.align', mode: 'Left' })).toBe(true)
    actor.stop()
  })

  it('applies the editor latest layout while unsynced and saves the updated diagram', async () => {
    const view = {
      ...mockView(),
      nodes: [{
        id: scalar.NodeId('a'),
        modelRef: scalar.Fqn('a'),
        parent: null,
        children: [],
        inEdges: [],
        outEdges: [],
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        labelBBox: { x: 0, y: 0, width: 100, height: 24 },
        kind: 'component',
        title: 'A',
        description: null,
        technology: null,
        color: 'primary',
        shape: 'rectangle',
        style: {},
        level: 0,
        tags: [],
      }],
    } satisfies LayoutedElementView
    const updated = { ...view, hash: 'applied-latest', title: 'Applied latest' }
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(async ({ input }) => ({
      requested: input.changes,
      applied: input.changes,
      waitForViewSync: false,
    }))
    const { actor } = createTestActor(
      view,
      [],
      editorActorLogic.provide({
        actors: {
          hotkey: fromCallback(() => () => {}),
          applyLatest: fromPromise<EditorCalls.ApplyLatestToManual.Output, EditorCalls.ApplyLatestToManual.Input>(
            async () => ({ updated }),
          ),
          executeChange: fromPromise(executeChange),
        },
      }),
    )
    try {
      actor.send({ type: 'update.features', features: { ...features, enableEditor: true } })
      const editor = actor.getSnapshot().children.editor
      if (!editor) {
        throw new Error('editor actor not found')
      }
      editor.send({ type: 'edit.move.start', subject: 'node' })
      editor.send({ type: 'edit.move.end' })
      expect(editor.getSnapshot().context.unsynced).toBe(true)

      editor.send({ type: 'change.latest-to-manual' })
      actor.send({
        type: 'update.view',
        source: 'external',
        view: { ...mockView(), hash: 'stale-external' },
        xynodes: [],
        xyedges: [],
      })
      expect(actor.getSnapshot().context.view.hash).toBe(mockView().hash)

      await vi.advanceTimersByTimeAsync(20)

      expect(actor.getSnapshot().context.view.hash).toBe(updated.hash)
      expect(editor.getSnapshot().context.unsynced).toBe(true)

      await vi.advanceTimersByTimeAsync(2_000)

      expect(executeChange).toHaveBeenCalledTimes(1)
      expect(executeChange.mock.calls[0]![0].input.changes).toContainEqual(
        expect.objectContaining({
          op: 'save-view-snapshot',
          // the snapshot hash is recalculated on save, so match the applied view by its title
          layout: expect.objectContaining({ title: updated.title }),
        }),
      )
      expect(editor.getSnapshot().context.unsynced).toBe(false)
    } finally {
      actor.stop()
    }
  })

  it('leaves comparing and switches back to manual layout on navigation', () => {
    const { actor, layoutTypeChanges } = createTestActor()
    actor.send({ type: 'compare.start' })
    switchLayout(actor, 'auto')

    actor.send({
      type: 'update.view',
      view: mockView({ id: 'another-view' }),
      xynodes: [],
      xyedges: [],
    })

    expect(isComparing(actor)).toBe(false)
    expect(actor.getSnapshot().context.view.id).toBe('another-view')
    expect(layoutTypeChanges).toEqual(['auto', 'manual'])
    actor.stop()
  })
})
