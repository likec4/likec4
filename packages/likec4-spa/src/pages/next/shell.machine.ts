import type { DiagramView, ViewId } from '@likec4/core/types'
import type { DiagramActorRef } from '@likec4/diagram'
import type { ActorRefFrom, AnyEventObject, SnapshotFrom } from 'xstate'
import { assertEvent, enqueueActions, fromCallback, setup } from 'xstate'
import { type LeftColumnActorRef, leftColumnMachine, selectLeftColumnPreferredOpen } from './leftColumn.machine'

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
  /**
   * The left dock of this tab (a child of the shell, stopped with the tab)
   */
  readonly leftColumn: LeftColumnActorRef
}

export interface ShellInput {
  /**
   * Creates and starts the diagram actor of a new tab.
   * The shell owns it: stops it when the tab closes or the shell is destroyed.
   */
  createDiagram: (view: DiagramView) => DiagramActorRef
  /**
   * Whether the left dock of the first tab starts open; later tabs take it from the active one
   */
  leftOpen: boolean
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
const leftColumnId = (tabId: string) => `leftColumn-${tabId}`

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
    // Every tab's dock follows its own diagram, active or not
    enqueue.sendTo(tab.leftColumn, { type: 'walkthrough.changed', active })
    if (tab.id === context.activeTabId) {
      enqueue.emit({ type: 'activeWalkthroughChanged', active })
    }
  })

/**
 * The docking shell: owns the diagram actors of its tabs and relays what they emit.
 *
 * Each diagram actor is a root of its own system (see {@link ShellTab.diagram}): the shell keeps
 * a reference, stops it with its tab, and hears it through a {@link diagramBridge} child.
 * Each tab has its left dock too ({@link leftColumnMachine}), a child the shell tells about the walkthrough of that tab.
 */
export const shellMachine = machine.createMachine({
  id: 'shell',
  context: ({ input }) => ({
    ...input,
    tabs: [],
    activeTabId: null,
    lastTabNum: 0,
  }),
  initial: 'running',
  states: {
    running: {
      on: {
        'tab.open': {
          // Creates the diagram actor: a side effect, run once when the event is processed
          actions: enqueueActions(({ context, event, enqueue }) => {
            const num = context.lastTabNum + 1
            const id = `tab-${num}`
            const diagram = context.createDiagram(event.view)
            const active = context.tabs.find(t => t.id === context.activeTabId)
            // The dock as the user keeps it in the tab opened from, without what a walkthrough did to it
            const leftOpen = active ? selectLeftColumnPreferredOpen(active.leftColumn.getSnapshot()) : context.leftOpen
            enqueue.assign(({ spawn }) => ({
              tabs: [...context.tabs, {
                id,
                viewId: event.view.id,
                diagram,
                walkthrough: false,
                leftColumn: spawn('leftColumn', { id: leftColumnId(id), input: { open: leftOpen } }),
              }],
              activeTabId: id,
              lastTabNum: num,
            }))
            enqueue.spawnChild('diagramBridge', {
              id: bridgeId(id),
              input: { tabId: id, diagram },
            })
            if (active?.walkthrough) {
              enqueue.emit({ type: 'activeWalkthroughChanged', active: false })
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
            enqueue.stopChild(tab.leftColumn)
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
              enqueue.stopChild(tab.leftColumn)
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
 * The left dock of the active tab, `null` with no tab
 */
export function selectLeftColumn(snapshot: ShellSnapshot): LeftColumnActorRef | null {
  return selectActiveTab(snapshot)?.leftColumn ?? null
}

/**
 * The tab shown in the shell, if any
 */
export function selectActiveTab(snapshot: ShellSnapshot): ShellTab | null {
  const { tabs, activeTabId } = snapshot.context
  return tabs.find(t => t.id === activeTabId) ?? null
}
