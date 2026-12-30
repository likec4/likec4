import type { EditorCalls } from './setup'
import type { EditorActorEvent } from './types'
import { scalar } from '@likec4/core/types'
import { describe, expect, it, vi } from 'vitest'
import { type ActorRefFrom, type AnyEventObject, createActor, fromPromise, setup, waitFor } from 'xstate'
import { shouldWaitForViewSync } from '../LikeC4EditorCallbacks'
import { nextAutoLayout } from './actions'
import { editorActorLogic } from './machine'

const change = {
  op: 'change-autolayout' as const,
  layout: {
    direction: 'LR' as const,
  },
}

function createTestActor(executeChange: EditorCalls.ExecuteChange) {
  const actor = createActor(
    editorActorLogic.provide({
      actors: {
        executeChange: fromPromise(executeChange),
      },
    }),
    {
      input: {
        viewId: scalar.ViewId('test'),
      },
    },
  )
  actor.start()
  return actor
}

const stubNode = {
  id: scalar.NodeId('a'),
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  children: [],
  inEdges: [],
  outEdges: [],
}

/**
 * Runs the editor under a stub `diagram` actor, so that edits can take snapshots
 */
function createActorWithDiagram(
  executeChange: EditorCalls.ExecuteChange,
  applyLatest?: EditorCalls.ApplyLatestToManual,
  /** The layout the diagram shows */
  layout: 'manual' | 'auto' = 'manual',
) {
  const received: AnyEventObject[] = []
  const diagramStub = setup({
    types: {
      events: {} as AnyEventObject,
    },
    actors: {
      editor: editorActorLogic.provide({
        actors: {
          executeChange: fromPromise(executeChange),
          ...(applyLatest && { applyLatest: fromPromise(applyLatest) }),
        },
      }),
    },
  }).createMachine({
    context: {
      view: {
        id: scalar.ViewId('test'),
        _layout: layout,
        nodes: [stubNode],
        edges: [],
      },
      xynodes: [{ id: stubNode.id, data: { id: stubNode.id } }],
      xyedges: [],
      xystore: {
        getState: () => ({
          nodeLookup: new Map([[stubNode.id, {
            data: {},
            measured: { width: stubNode.width, height: stubNode.height },
            internals: { positionAbsolute: { x: stubNode.x, y: stubNode.y } },
          }]]),
          edgeLookup: new Map(),
        }),
      },
    },
    invoke: {
      id: 'editor',
      systemId: 'editor',
      src: 'editor',
      input: { viewId: scalar.ViewId('test') },
    },
    on: {
      '*': {
        actions: ({ event }) => received.push(event),
      },
    },
  })
  const root = createActor(diagramStub, { systemId: 'diagram' })
  root.start()
  const editor: ActorRefFrom<typeof editorActorLogic> | undefined = root.system.get('editor')
  if (!editor) {
    throw new Error('editor actor not found')
  }
  return { root, editor, received }
}

describe('editor sync queue', () => {
  it('preserves synchronization unless a callback explicitly opts out', () => {
    expect(shouldWaitForViewSync()).toBe(true)
    expect(shouldWaitForViewSync({ waitForViewSync: true })).toBe(true)
    expect(shouldWaitForViewSync({ waitForViewSync: false })).toBe(false)
  })

  it('returns to idle without waiting when the callback does not publish a refreshed view', async () => {
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(async ({ input }) => ({
      requested: input.changes,
      applied: input.changes,
      waitForViewSync: false,
    }))
    const actor = createTestActor(executeChange)

    actor.send({ type: 'change.view', change })

    await waitFor(
      actor,
      snapshot => executeChange.mock.calls.length === 1 && !snapshot.hasTag('busy'),
      { timeout: 500 },
    )
    expect(actor.getSnapshot().matches({ syncQueue: 'idle' })).toBe(true)
    actor.stop()
  })

  it('waits until the refreshed view arrives when synchronization is expected', async () => {
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(async ({ input }) => ({
      requested: input.changes,
      applied: input.changes,
      waitForViewSync: true,
    }))
    const actor = createTestActor(executeChange)

    actor.send({ type: 'change.view', change })

    await waitFor(
      actor,
      snapshot =>
        (snapshot.value as unknown as { syncQueue: { process: string } }).syncQueue.process === 'waitViewSynced',
      { timeout: 500 },
    )
    expect(actor.getSnapshot().hasTag('busy')).toBe(true)

    actor.send({ type: 'view.synched' })
    await waitFor(actor, snapshot => !snapshot.hasTag('busy'), { timeout: 500 })
    expect(actor.getSnapshot().matches({ syncQueue: 'idle' })).toBe(true)
    actor.stop()
  })

  it('retains a failed snapshot for recovery and clears unsynced only after retry succeeds', async () => {
    let rejectExecution!: (error: Error) => void
    let resolveRetry!: (value: Awaited<ReturnType<EditorCalls.ExecuteChange>>) => void
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(({ input }) => {
      if (executeChange.mock.calls.length > 1) {
        return new Promise(resolve => {
          resolveRetry = resolve
        })
      }
      return new Promise((_, reject) => {
        rejectExecution = reject
      })
    })
    const { root, editor } = createActorWithDiagram(executeChange)

    editor.send({ type: 'edit.move.start', subject: 'node' })
    editor.send({ type: 'edit.move.end' })
    await waitFor(editor, () => executeChange.mock.calls.length === 1, { timeout: 2_000 })

    expect(editor.getSnapshot().context.unsynced).toBe(true)
    rejectExecution(new Error('save failed'))
    await waitFor(editor, snapshot => !snapshot.hasTag('busy'), { timeout: 500 })
    expect(editor.getSnapshot().context.unsynced).toBe(true)
    expect(editor.getSnapshot().context.syncQueue).toContain('sync-snapshot')
    expect(executeChange).toHaveBeenCalledTimes(1)

    editor.send({ type: 'change.view', change })
    await waitFor(editor, () => executeChange.mock.calls.length === 2, { timeout: 500 })
    expect(executeChange.mock.calls[1]![0].input.changes).toContainEqual(
      expect.objectContaining({ op: 'save-view-snapshot' }),
    )
    expect(editor.getSnapshot().context.unsynced).toBe(true)

    resolveRetry({
      requested: executeChange.mock.calls[1]![0].input.changes,
      applied: executeChange.mock.calls[1]![0].input.changes,
      waitForViewSync: false,
    })
    await waitFor(editor, snapshot => !snapshot.hasTag('busy') && !snapshot.context.unsynced, { timeout: 500 })

    root.stop()
  })

  it('clears unsynced after a save but preserves edits made while that save was running', async () => {
    let resolveFirst!: (value: Awaited<ReturnType<EditorCalls.ExecuteChange>>) => void
    let resolveSecond!: (value: Awaited<ReturnType<EditorCalls.ExecuteChange>>) => void
    let calls = 0
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(async ({ input }) => {
      calls++
      if (calls === 1) {
        return await new Promise(resolve => {
          resolveFirst = resolve
        })
      }
      if (calls === 2) {
        return await new Promise(resolve => {
          resolveSecond = resolve
        })
      }
      return {
        requested: input.changes,
        applied: input.changes,
        waitForViewSync: false,
      }
    })
    const { root, editor } = createActorWithDiagram(executeChange)

    editor.send({ type: 'edit.move.start', subject: 'node' })
    editor.send({ type: 'edit.move.end' })
    await waitFor(editor, () => executeChange.mock.calls.length === 1, { timeout: 2_000 })

    editor.send({ type: 'edit.move.start', subject: 'node' })
    editor.send({ type: 'edit.move.end' })
    await waitFor(editor, snapshot => snapshot.context.syncQueue.includes('sync-snapshot'), { timeout: 500 })
    resolveFirst({
      requested: executeChange.mock.calls[0]![0].input.changes,
      applied: executeChange.mock.calls[0]![0].input.changes,
      waitForViewSync: false,
    })

    await waitFor(editor, () => executeChange.mock.calls.length === 2, { timeout: 500 })
    expect(editor.getSnapshot().context.unsynced).toBe(true)
    resolveSecond({
      requested: executeChange.mock.calls[1]![0].input.changes,
      applied: executeChange.mock.calls[1]![0].input.changes,
      waitForViewSync: false,
    })
    await waitFor(editor, snapshot => !snapshot.hasTag('busy') && !snapshot.context.unsynced, { timeout: 500 })

    root.stop()
  })

  it('does not lock editing while syncing changes', async () => {
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(async ({ input }) => ({
      requested: input.changes,
      applied: input.changes,
      waitForViewSync: true,
    }))
    const actor = createTestActor(executeChange)

    actor.send({ type: 'change.view', change })

    await waitFor(actor, snapshot => snapshot.hasTag('busy'), { timeout: 500 })
    expect(actor.getSnapshot().hasTag('locked')).toBe(false)
    actor.stop()
  })

  it('queues edits made while a sync is in progress instead of dropping them', async () => {
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(async ({ input }) => ({
      requested: input.changes,
      applied: input.changes,
      waitForViewSync: true,
    }))
    const actor = createTestActor(executeChange)

    actor.send({ type: 'change.view', change })
    await waitFor(
      actor,
      snapshot =>
        (snapshot.value as unknown as { syncQueue: { process: string } }).syncQueue.process === 'waitViewSynced',
      { timeout: 500 },
    )

    actor.send({ type: 'change.sync-snapshot' })

    expect(actor.getSnapshot().hasTag('busy')).toBe(true)
    expect(actor.getSnapshot().context.syncQueue).toEqual(['sync-snapshot'])
    actor.stop()
  })

  it.each(['executeChanges', 'waitViewSynced'])('saves view changes received during %s', async state => {
    let finishFirst!: () => void
    const firstSaved = new Promise<void>(resolve => {
      finishFirst = resolve
    })
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(async ({ input }) => {
      await firstSaved
      return { requested: input.changes, applied: input.changes, waitForViewSync: true }
    })
    const actor = createTestActor(executeChange)
    const styleChange = (style: { color: 'amber' } | { shape: 'cylinder' } | { border: 'dashed' }) => ({
      op: 'change-element-style' as const,
      targets: [scalar.Fqn('customer')] as [scalar.Fqn],
      style,
    })

    actor.send({ type: 'change.view', change: styleChange({ color: 'amber' }) })
    if (state === 'waitViewSynced') {
      finishFirst()
    }
    await waitFor(
      actor,
      snapshot => (snapshot.value as unknown as { syncQueue: { process: string } }).syncQueue.process === state,
      { timeout: 500 },
    )

    actor.send({ type: 'change.view', change: styleChange({ shape: 'cylinder' }) })
    actor.send({ type: 'change.view', change: styleChange({ border: 'dashed' }) })
    finishFirst()
    await waitFor(
      actor,
      snapshot =>
        (snapshot.value as unknown as { syncQueue: { process: string } }).syncQueue.process === 'waitViewSynced',
      { timeout: 500 },
    )
    actor.send({ type: 'view.synched' })
    await waitFor(actor, () => executeChange.mock.calls.length === 2, { timeout: 500 })

    // Both changes are saved, once and in the order they were made
    expect(executeChange.mock.calls[1]![0].input.changes).toEqual([
      styleChange({ shape: 'cylinder' }),
      styleChange({ border: 'dashed' }),
    ])
    await waitFor(
      actor,
      snapshot =>
        (snapshot.value as unknown as { syncQueue: { process: string } }).syncQueue.process === 'waitViewSynced',
      { timeout: 500 },
    )
    actor.send({ type: 'view.synched' })
    await waitFor(actor, snapshot => !snapshot.hasTag('busy'), { timeout: 500 })
    expect(actor.getSnapshot().context.syncQueue).toEqual([])
    expect(executeChange).toHaveBeenCalledTimes(2)
    actor.stop()
  })

  it.each(
    [
      ['direction, then spacing', [{ direction: 'TB' }, { nodeSep: 200, rankSep: 300 }]],
      ['spacing, then direction', [{ nodeSep: 200, rankSep: 300 }, { direction: 'TB' }]],
    ] as const,
  )('keeps both auto layout changes made before the view is refreshed: %s', async (_, [first, second]) => {
    let finishFirst!: () => void
    const firstSaved = new Promise<void>(resolve => {
      finishFirst = resolve
    })
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(async ({ input }) => {
      await firstSaved
      return { requested: input.changes, applied: input.changes, waitForViewSync: false }
    })
    const actor = createTestActor(executeChange)
    // As the layout controls do, while the view still has the old auto layout
    const viewLayout = { direction: 'LR' as const, nodeSep: 100, rankSep: 120 }
    const changeAutoLayout = (change: typeof first | typeof second) =>
      actor.send({
        type: 'change.view',
        change: nextAutoLayout(viewLayout, actor.getSnapshot().context.queuedAutoLayout, change),
      })

    changeAutoLayout(first)
    await waitFor(actor, () => executeChange.mock.calls.length === 1, { timeout: 500 })
    changeAutoLayout(second)
    finishFirst()
    await waitFor(actor, snapshot => !snapshot.hasTag('busy'), { timeout: 500 })

    expect(executeChange.mock.calls.map(([{ input }]) => input.changes)).toEqual([
      [{ op: 'change-autolayout', layout: { ...viewLayout, ...first } }],
      [{ op: 'change-autolayout', layout: { direction: 'TB', nodeSep: 200, rankSep: 300 } }],
    ])
    // Once idle, the view is the source of truth again
    expect(actor.getSnapshot().context.queuedAutoLayout).toBeNull()
    actor.stop()
  })

  it('does not queue view changes while applying latest to manual', async () => {
    const { root, editor } = createActorWithDiagram(vi.fn<EditorCalls.ExecuteChange>(), () => new Promise(() => {}))

    editor.send({ type: 'change.latest-to-manual' })
    await waitFor(editor, snapshot => snapshot.hasTag('locked'), { timeout: 500 })
    editor.send({ type: 'change.view', change })

    expect(editor.getSnapshot().hasTag('locked')).toBe(true)
    expect(editor.getSnapshot().context.syncQueue).toEqual([])
    root.stop()
  })

  it.each(
    [
      ['the manual layout the diagram shows', 'manual', true],
      ['the manual layout as it is saved, while the diagram shows the latest', 'auto', false],
    ] as const,
  )('applies latest to %s', async (_, layout, sendsCurrent) => {
    const applyLatest = vi.fn<EditorCalls.ApplyLatestToManual>(() => new Promise(() => {}))
    const { root, editor } = createActorWithDiagram(vi.fn<EditorCalls.ExecuteChange>(), applyLatest, layout)

    editor.send({ type: 'change.latest-to-manual' })
    await waitFor(editor, snapshot => snapshot.hasTag('locked'), { timeout: 500 })

    expect(applyLatest).toHaveBeenCalledOnce()
    const input = applyLatest.mock.calls[0]![0].input
    expect(input.viewId).toBe('test')
    // without the layout the host takes the saved one: the diagram has only the latest to give
    expect(input.current !== undefined).toBe(sendsCurrent)
    root.stop()
  })

  it.each<[string, EditorActorEvent]>(
    [
      ['delete.nodes-edges', { type: 'delete.nodes-edges', nodeIds: [], edgeIds: [] }],
      ['undo', { type: 'undo' }],
    ],
  )('applies and queues %s received while a sync is in progress', async (_, event) => {
    const executeChange = vi.fn<EditorCalls.ExecuteChange>(async ({ input }) => ({
      requested: input.changes,
      applied: input.changes,
      waitForViewSync: true,
    }))
    const { root, editor, received } = createActorWithDiagram(executeChange)

    // Create history entry for undo
    editor.send({ type: 'edit.move.start', subject: 'node' })
    editor.send({ type: 'edit.move.end' })
    editor.send({ type: 'change.view', change })
    await waitFor(
      editor,
      snapshot =>
        (snapshot.value as unknown as { syncQueue: { process: string } }).syncQueue.process === 'waitViewSynced',
      { timeout: 500 },
    )
    received.length = 0

    editor.send(event)

    // Local view is updated immediately
    expect(received).toContainEqual(expect.objectContaining({ type: 'update.view', source: 'editor' }))
    expect(editor.getSnapshot().context.unsynced).toBe(true)

    // Scheduled sync snapshot is queued, not dropped
    await waitFor(editor, snapshot => snapshot.context.syncQueue.includes('sync-snapshot'), { timeout: 500 })

    // After current sync completes, queued snapshot is processed
    editor.send({ type: 'view.synched' })
    await waitFor(editor, () => executeChange.mock.calls.length === 2, { timeout: 500 })
    expect(executeChange.mock.calls[1]![0].input.changes).toContainEqual(
      expect.objectContaining({ op: 'save-view-snapshot' }),
    )
    root.stop()
  })
})
