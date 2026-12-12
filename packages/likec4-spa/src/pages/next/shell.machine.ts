import type { DiagramView, ProjectId } from '@likec4/core/types'
import type { ActorRefFrom, SnapshotFrom } from 'xstate'
import { type useDiagramActorLogic, createDiagramActor } from '@likec4/diagram'
import { enqueueActions, setup } from 'xstate'
import { type TabActorRef, selectLeftDockPreferredOpen, tabMachine } from './tab.machine'

/**
 * Logic of the diagram actors, with the editor of the page
 */
export type DiagramLogic = ReturnType<typeof useDiagramActorLogic>

/**
 * The tab of a URL with no `tab` search parameter
 */
export const DEFAULT_TAB_ID = 'main'

export interface ShellInput {
  /**
   * The shell creates the diagram of each tab from this logic
   */
  readonly diagramLogic: DiagramLogic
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
  /**
   * The tab of the URL, as last heard
   */
  readonly activeTabId: string | null
}

export type ShellEvents =
  /**
   * The URL shows a tab: `tabId` (its `tab` search parameter), in this project, on this view.
   * Creates the tab if there is none with this id.
   */
  | { type: 'url.changed'; tabId: string; projectId: ProjectId; view: DiagramView }
  | { type: 'tab.close'; tabId: string }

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

const findTab = (context: ShellContext, tabId: string | null): TabActorRef | null =>
  context.tabs.find(t => t.id === tabId) ?? null

/**
 * The docking shell: the tabs, each an actor of its own ({@link tabMachine}) with its diagram and left dock.
 *
 * The URL tells which tab is shown, and where it is (project and view): the shell follows it with `url.changed`,
 * creating the tab if needed, so the tabs come back from the URL. A tab moved to another project gets a new diagram.
 * Stopping the shell stops the tabs, and the diagrams with them.
 */
export const shellMachine = machine.createMachine({
  id: 'shell',
  context: ({ input }) => ({
    ...input,
    tabs: [],
    activeTabId: null,
  }),
  on: {
    'url.changed': {
      actions: enqueueActions(({ context, event, enqueue }) => {
        const { tabId, projectId, view } = event
        const tab = findTab(context, tabId)
        // A diagram is a root actor of its own system (see `TabContext.diagram`): created here, owned by the tab
        const createDiagram = () => createDiagramActor({ logic: context.diagramLogic, projectId, view })
        if (!tab) {
          const active = findTab(context, context.activeTabId)
          // The dock as the user keeps it in the tab opened from, without what a walkthrough did to it
          const leftOpen = active ? selectLeftDockPreferredOpen(active.getSnapshot()) : context.leftOpen
          const diagram = createDiagram()
          enqueue.assign(({ spawn }) => ({
            tabs: [
              ...context.tabs,
              spawn('tab', { id: tabId, input: { id: tabId, projectId, viewId: view.id, diagram, leftOpen } }),
            ],
          }))
        } else if (tab.getSnapshot().context.projectId !== projectId) {
          enqueue.sendTo(tab, { type: 'project.changed', projectId, viewId: view.id, diagram: createDiagram() })
        } else {
          enqueue.sendTo(tab, { type: 'view.changed', viewId: view.id })
        }
        if (context.activeTabId !== tabId) {
          enqueue.assign({ activeTabId: tabId })
        }
      }),
    },
    'tab.close': {
      actions: enqueueActions(({ context, event, enqueue }) => {
        const tab = findTab(context, event.tabId)
        if (!tab) {
          return
        }
        enqueue.stopChild(tab)
        enqueue.assign({
          tabs: context.tabs.filter(t => t !== tab),
          activeTabId: context.activeTabId === tab.id ? null : context.activeTabId,
        })
      }),
    },
  },
})

export type ShellActorRef = ActorRefFrom<typeof shellMachine>
export type ShellSnapshot = SnapshotFrom<typeof shellMachine>

/**
 * The tab the URL last showed, if any
 */
export function selectActiveTab(snapshot: ShellSnapshot): TabActorRef | null {
  return findTab(snapshot.context, snapshot.context.activeTabId)
}

/**
 * The tab with this id, if any
 */
export function selectTab(tabId: string) {
  return (snapshot: ShellSnapshot): TabActorRef | null => findTab(snapshot.context, tabId)
}
