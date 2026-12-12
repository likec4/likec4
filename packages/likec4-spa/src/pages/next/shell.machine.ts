import type { DiagramView, ProjectId, ViewId } from '@likec4/core/types'
import type { ActorRefFrom, SnapshotFrom } from 'xstate'
import { type useDiagramActorLogic, createDiagramActor } from '@likec4/diagram'
import { enqueueActions, setup } from 'xstate'
import { type TabActorRef, selectLeftDockPreferredOpen, tabMachine } from './tab.machine'

/**
 * Logic of the diagram actors, with the editor of the page
 */
export type DiagramLogic = ReturnType<typeof useDiagramActorLogic>

export interface ShellInput {
  /**
   * The shell creates the diagram of each tab from this logic, in this project
   */
  readonly diagramLogic: DiagramLogic
  readonly projectId: ProjectId
  /**
   * Whether the left dock of the first tab starts open; later tabs take it from the active one
   */
  readonly leftOpen: boolean
}

export interface ShellContext extends ShellInput {
  /**
   * The tab actors, children of the shell, in the order of the tab bar
   */
  readonly tabs: ReadonlyArray<TabActorRef>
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

const machine = setup({
  types: {
    context: {} as ShellContext,
    input: {} as ShellInput,
    events: {} as ShellEvents,
  },
  actors: {
    tab: tabMachine,
  },
})

const findActiveTab = (context: ShellContext): TabActorRef | null =>
  context.tabs.find(t => t.id === context.activeTabId) ?? null

/**
 * The docking shell: its tabs, and which one is shown.
 *
 * Each tab is an actor of its own ({@link tabMachine}), a child of the shell: its diagram and its left dock.
 * Opening a tab creates its diagram, and hands it to the tab; stopping the shell stops the tabs, and the diagrams with them.
 */
export const shellMachine = machine.createMachine({
  id: 'shell',
  context: ({ input }) => ({
    ...input,
    tabs: [],
    activeTabId: null,
    lastTabNum: 0,
  }),
  on: {
    'tab.open': {
      actions: enqueueActions(({ context, event, enqueue }) => {
        const num = context.lastTabNum + 1
        const id = `tab-${num}`
        const active = findActiveTab(context)
        // The dock as the user keeps it in the tab opened from, without what a walkthrough did to it
        const leftOpen = active ? selectLeftDockPreferredOpen(active.getSnapshot()) : context.leftOpen
        // A root actor of its own system (see `TabContext.diagram`): created here, owned by the tab
        const diagram = createDiagramActor({
          logic: context.diagramLogic,
          projectId: context.projectId,
          view: event.view,
        })
        enqueue.assign(({ spawn }) => ({
          tabs: [...context.tabs, spawn('tab', { id, input: { id, viewId: event.view.id, diagram, leftOpen } })],
          activeTabId: id,
          lastTabNum: num,
        }))
      }),
    },
    'tab.close': {
      actions: enqueueActions(({ context, event, enqueue }) => {
        const tab = context.tabs.find(t => t.id === event.tabId)
        if (!tab) {
          return
        }
        enqueue.stopChild(tab)
        const tabs = context.tabs.filter(t => t !== tab)
        enqueue.assign({
          tabs,
          activeTabId: tab.id === context.activeTabId ? (tabs.at(-1)?.id ?? null) : context.activeTabId,
        })
      }),
    },
    'tab.activate': {
      guard: ({ context, event }) =>
        event.tabId !== context.activeTabId && context.tabs.some(t => t.id === event.tabId),
      actions: enqueueActions(({ event, enqueue }) => {
        enqueue.assign({ activeTabId: event.tabId })
      }),
    },
    'tab.viewChanged': {
      actions: enqueueActions(({ context, event, enqueue }) => {
        const active = findActiveTab(context)
        if (active) {
          enqueue.sendTo(active, { type: 'view.changed', viewId: event.viewId })
        }
      }),
    },
  },
})

export type ShellActorRef = ActorRefFrom<typeof shellMachine>
export type ShellSnapshot = SnapshotFrom<typeof shellMachine>

/**
 * The tab shown in the shell, if any
 */
export function selectActiveTab(snapshot: ShellSnapshot): TabActorRef | null {
  return findActiveTab(snapshot.context)
}
