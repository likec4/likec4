import type { DiagramView, DynamicViewDisplayVariant, ProjectId } from '@likec4/core/types'
import type { ActorRefFrom, SnapshotFrom } from 'xstate'
import {
  type DiagramActorInput,
  type useDiagramActorLogic,
  type ViewPaddings,
  createDiagramActor,
} from '@likec4/diagram'
import { assertEvent, enqueueActions, setup } from 'xstate'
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
   * What the diagrams are created with: the features of the shell, the padding of the layout...
   * The shell decides it once; only the padding changes later, with `fitPadding.changed`.
   */
  readonly diagramInput: DiagramActorInput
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
   * The tab shown: one of the tabs while `active`, `null` while `idle`
   */
  readonly activeTabId: string | null
}

export type ShellEvents =
  /**
   * The URL shows a tab: `tabId` (its `tab` search parameter), in this project, on this view.
   * Creates the tab if there is none with this id.
   * `dynamicViewVariant` (the `dynamic` search parameter) only sets up a diagram the shell creates:
   * after that the variant is the diagram's own.
   */
  | {
    type: 'url.changed'
    tabId: string
    projectId: ProjectId
    view: DiagramView
    dynamicViewVariant?: DynamicViewDisplayVariant | undefined
  }
  | { type: 'tab.close'; tabId: string }
  /**
   * The area the diagrams fit into changed (the docks around them): for the open tabs and the ones to come
   */
  | { type: 'fitPadding.changed'; padding: ViewPaddings }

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
 * Shows the tab of the URL: creates it, moves it to its view, or gives it a new diagram in another project
 */
const showUrlTab = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, 'url.changed')
    const { tabId, projectId, view, dynamicViewVariant } = event
    const tab = findTab(context, tabId)
    // A diagram is a root actor of its own system (see `TabContext.diagram`): created here, owned by the tab
    const createDiagram = () =>
      createDiagramActor({
        logic: context.diagramLogic,
        projectId,
        view,
        input: dynamicViewVariant ? { ...context.diagramInput, dynamicViewVariant } : context.diagramInput,
      })
    if (!tab) {
      const active = findTab(context, context.activeTabId)
      // The dock as the user keeps it in the tab opened from, without what a walkthrough did to it
      const leftOpen = active ? selectLeftDockPreferredOpen(active.getSnapshot()) : context.leftOpen
      const diagram = createDiagram()
      enqueue.assign(({ spawn }) => ({
        tabs: [
          ...context.tabs,
          spawn('tab', { id: tabId, input: { id: tabId, projectId, view, diagram, leftOpen } }),
        ],
      }))
    } else if (tab.getSnapshot().context.projectId !== projectId) {
      enqueue.sendTo(tab, { type: 'project.changed', projectId, view, diagram: createDiagram() })
    } else {
      enqueue.sendTo(tab, { type: 'view.changed', view })
    }
    if (context.activeTabId !== tabId) {
      enqueue.assign({ activeTabId: tabId })
    }
  })

/**
 * Stops a tab; if it was the active one, the last of the others becomes active
 */
const closeTab = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, 'tab.close')
    const tab = findTab(context, event.tabId)
    if (!tab) {
      return
    }
    enqueue.stopChild(tab)
    const tabs = context.tabs.filter(t => t !== tab)
    enqueue.assign({
      tabs,
      activeTabId: context.activeTabId === tab.id ? (tabs.at(-1)?.id ?? null) : context.activeTabId,
    })
  })

/**
 * The docking shell: the tabs, each an actor of its own ({@link tabMachine}) with its diagram and left dock,
 * and the one shown.
 *
 * - `idle`: no tab yet;
 * - `active`: a tab is shown, always one of the tabs.
 *
 * The URL tells which tab to show, and where it is (project and view): the shell follows it with `url.changed`,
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
    'fitPadding.changed': {
      actions: enqueueActions(({ context, event, enqueue }) => {
        enqueue.assign({ diagramInput: { ...context.diagramInput, fitViewPadding: event.padding } })
        for (const tab of context.tabs) {
          enqueue.sendTo(tab, event)
        }
      }),
    },
  },
  initial: 'idle',
  states: {
    idle: {
      on: {
        'url.changed': {
          target: 'active',
          actions: showUrlTab(),
        },
      },
    },
    active: {
      on: {
        'url.changed': {
          actions: showUrlTab(),
        },
        'tab.close': [
          {
            guard: ({ context }) => context.tabs.length <= 1,
            target: 'idle',
            actions: closeTab(),
          },
          {
            actions: closeTab(),
          },
        ],
      },
    },
  },
})

export type ShellActorRef = ActorRefFrom<typeof shellMachine>
export type ShellSnapshot = SnapshotFrom<typeof shellMachine>

/**
 * The tab shown, `null` while the shell is `idle`
 */
export function selectActiveTab(snapshot: ShellSnapshot): TabActorRef | null {
  return snapshot.matches('active') ? findTab(snapshot.context, snapshot.context.activeTabId) : null
}
