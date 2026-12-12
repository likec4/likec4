import type { DiagramView, ViewId } from '@likec4/core/types'
import type { DiagramActorRef } from '@likec4/diagram'
import type { ActorRefFrom, AnyEventObject, SnapshotFrom } from 'xstate'
import { assertEvent, enqueueActions, fromCallback, setup } from 'xstate'
import { type LeftColumnActorRef, leftColumnMachine } from './leftColumn.machine'

/**
 * An open view: a diagram actor of its own
 */
export interface ShellTab {
  readonly id: string
  /**
   * The view shown in the tab (the URL shows the active tab's)
   */
  readonly viewId: ViewId
  /**
   * A root actor with its own system, created by {@link ShellInput.createDiagram}:
   * the diagram registers system-wide ids (`diagram`, `overlays`...), two of them cannot share a system
   */
  readonly diagram: DiagramActorRef
  /**
   * A walkthrough runs in this tab
   */
  readonly walkthrough: boolean
}

export interface ShellInput {
  /**
   * Creates and starts the diagram actor of a new tab.
   * The shell owns it: stops it when the tab closes or the shell is destroyed.
   */
  createDiagram: (view: DiagramView) => DiagramActorRef
}

export interface ShellContext extends ShellInput {
  readonly tabs: ReadonlyArray<ShellTab>
  readonly activeTabId: string | null
  readonly lastTabNum: number
}

export type ShellEvents =
  | { type: 'tab.open'; view: DiagramView }
  | { type: 'tab.close'; tabId: string }
  | { type: 'tab.activate'; tabId: string }
  /**
   * The active tab navigated to another view
   */
  | { type: 'tab.viewChanged'; viewId: ViewId }
  /**
   * Relayed from a diagram by its bridge
   */
  | { type: 'diagram.walkthroughStarted'; tabId: string }
  | { type: 'diagram.walkthroughStopped'; tabId: string }
  /**
   * Stops every diagram, the shell is done
   */
  | { type: 'destroy' }

export type ShellEmitted =
  /**
   * The active tab started or stopped a walkthrough (or another tab became active)
   */
  { type: 'activeWalkthroughChanged'; active: boolean }

/**
 * Listens to the events a diagram emits and sends them to the shell, tagged with the tab.
 * One per tab, stopped with it.
 */
export const diagramBridge = fromCallback<AnyEventObject, { tabId: string; diagram: DiagramActorRef }>(
  ({ input: { tabId, diagram }, sendBack }) => {
    const subscriptions = [
      diagram.on('walkthroughStarted', () => sendBack({ type: 'diagram.walkthroughStarted', tabId })),
      diagram.on('walkthroughStopped', () => sendBack({ type: 'diagram.walkthroughStopped', tabId })),
    ]
    return () => {
      for (const subscription of subscriptions) {
        subscription.unsubscribe()
      }
    }
  },
)

const bridgeId = (tabId: string) => `bridge-${tabId}`

/**
 * Id of the left column child: what the left dock shows
 */
export const LEFT_COLUMN = 'leftColumn'

const machine = setup({
  types: {
    context: {} as ShellContext,
    input: {} as ShellInput,
    events: {} as ShellEvents,
    emitted: {} as ShellEmitted,
  },
  actors: {
    diagramBridge,
    leftColumn: leftColumnMachine,
  },
})

const setWalkthrough = (active: boolean) =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, ['diagram.walkthroughStarted', 'diagram.walkthroughStopped'])
    const tab = context.tabs.find(t => t.id === event.tabId)
    if (!tab || tab.walkthrough === active) {
      return
    }
    enqueue.assign({
      tabs: context.tabs.map(t => t === tab ? { ...t, walkthrough: active } : t),
    })
    if (tab.id === context.activeTabId) {
      enqueue.emit({ type: 'activeWalkthroughChanged', active: active })
      enqueue.sendTo(LEFT_COLUMN, { type: 'walkthrough.changed', active: active })
    }
  })

/**
 * The docking shell: owns the diagram actors of its tabs and relays what they emit.
 *
 * Each diagram actor is a root of its own system (see {@link ShellTab.diagram}): the shell keeps
 * a reference, stops it with its tab, and hears it through a {@link diagramBridge} child.
 * The left column ({@link leftColumnMachine}) is a child: the shell tells it about the walkthrough of the active tab.
 */
export const shellMachine = machine.createMachine({
  id: 'shell',
  context: ({ input }) => ({
    ...input,
    tabs: [],
    activeTabId: null,
    lastTabNum: 0,
  }),
  // Hears the walkthrough of the active tab from the shell, not from the diagrams
  invoke: {
    id: LEFT_COLUMN,
    src: 'leftColumn',
  },
  initial: 'running',
  states: {
    running: {
      on: {
        'tab.open': {
          // Creates the diagram actor: a side effect, run once when the event is processed
          actions: enqueueActions(({ context, event, enqueue }) => {
            const num = context.lastTabNum + 1
            const tab: ShellTab = {
              id: `tab-${num}`,
              viewId: event.view.id,
              diagram: context.createDiagram(event.view),
              walkthrough: false,
            }
            const wasWalkthrough = context.tabs.find(t => t.id === context.activeTabId)?.walkthrough ?? false
            enqueue.assign({
              tabs: [...context.tabs, tab],
              activeTabId: tab.id,
              lastTabNum: num,
            })
            enqueue.spawnChild('diagramBridge', {
              id: bridgeId(tab.id),
              input: { tabId: tab.id, diagram: tab.diagram },
            })
            if (wasWalkthrough) {
              enqueue.emit({ type: 'activeWalkthroughChanged', active: false })
              enqueue.sendTo(LEFT_COLUMN, { type: 'walkthrough.changed', active: false })
            }
          }),
        },
        'tab.close': {
          actions: enqueueActions(({ context, event, enqueue }) => {
            const tab = context.tabs.find(t => t.id === event.tabId)
            if (!tab) {
              return
            }
            enqueue.stopChild(bridgeId(tab.id))
            enqueue(() => tab.diagram.stop())
            const tabs = context.tabs.filter(t => t !== tab)
            if (tab.id !== context.activeTabId) {
              enqueue.assign({ tabs })
              return
            }
            const next = tabs.at(-1) ?? null
            enqueue.assign({ tabs, activeTabId: next?.id ?? null })
            if (tab.walkthrough !== (next?.walkthrough ?? false)) {
              enqueue.emit({ type: 'activeWalkthroughChanged', active: next?.walkthrough ?? false })
              enqueue.sendTo(LEFT_COLUMN, { type: 'walkthrough.changed', active: next?.walkthrough ?? false })
            }
          }),
        },
        'tab.activate': {
          guard: ({ context, event }) =>
            event.tabId !== context.activeTabId && context.tabs.some(t => t.id === event.tabId),
          actions: enqueueActions(({ context, event, enqueue }) => {
            const wasWalkthrough = context.tabs.find(t => t.id === context.activeTabId)?.walkthrough ?? false
            const next = context.tabs.find(t => t.id === event.tabId)
            enqueue.assign({ activeTabId: event.tabId })
            if (next && next.walkthrough !== wasWalkthrough) {
              enqueue.emit({ type: 'activeWalkthroughChanged', active: next.walkthrough })
              enqueue.sendTo(LEFT_COLUMN, { type: 'walkthrough.changed', active: next.walkthrough })
            }
          }),
        },
        'tab.viewChanged': {
          actions: enqueueActions(({ context, event, enqueue }) => {
            const active = context.tabs.find(t => t.id === context.activeTabId)
            if (!active || active.viewId === event.viewId) {
              return
            }
            enqueue.assign({
              tabs: context.tabs.map(t => t === active ? { ...t, viewId: event.viewId } : t),
            })
          }),
        },
        'diagram.walkthroughStarted': {
          actions: setWalkthrough(true),
        },
        'diagram.walkthroughStopped': {
          actions: setWalkthrough(false),
        },
        'destroy': {
          target: 'destroyed',
          actions: enqueueActions(({ context, enqueue }) => {
            for (const tab of context.tabs) {
              enqueue.stopChild(bridgeId(tab.id))
              enqueue(() => tab.diagram.stop())
            }
            enqueue.assign({ tabs: [], activeTabId: null })
          }),
        },
      },
    },
    destroyed: {
      type: 'final',
    },
  },
})

export type ShellActorRef = ActorRefFrom<typeof shellMachine>
export type ShellSnapshot = SnapshotFrom<typeof shellMachine>

/**
 * The left column child of the shell, `null` until the shell starts
 */
export function selectLeftColumn(snapshot: ShellSnapshot): LeftColumnActorRef | null {
  return snapshot.children[LEFT_COLUMN] ?? null
}

/**
 * The tab shown in the shell, if any
 */
export function selectActiveTab(snapshot: ShellSnapshot): ShellTab | null {
  const { tabs, activeTabId } = snapshot.context
  return tabs.find(t => t.id === activeTabId) ?? null
}
