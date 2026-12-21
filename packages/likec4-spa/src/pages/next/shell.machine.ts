import type { DiagramView, DynamicViewDisplayVariant, ProjectId } from '@likec4/core/types'
import type { ActorRefFrom, SnapshotFrom } from 'xstate'
import type { SavedTab } from './tab.state'
import {
  type DiagramActorInput,
  type useDiagramActorLogic,
  createDiagramActor,
} from '@likec4/diagram'
import { shallowEqual } from 'fast-equals'
import { assertEvent, fromCallback, setup } from 'xstate'
import { type DockEvent, type DockState, type TabLayout, reduceDock, selectFitPadding } from './dock'
import {
  type TabActorRef,
  type TabSnapshot,
  selectInspectorHidden,
  selectIsWalkthrough,
  selectLeftDockOpen,
  selectLeftDockPreferredOpen,
  selectSavedTab,
  tabMachine,
} from './tab.machine'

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
   * What the diagrams are created with: the features of the shell...
   * The shell decides it once; only the padding changes later, with the layout (see {@link selectFitPadding}).
   */
  readonly diagramInput: DiagramActorInput
  /**
   * The layout to start with (as the last visit left it). The left dock of the first tab starts as it is;
   * later tabs take it from the active one.
   */
  readonly dock: DockState
  /**
   * Tabs saved before (a reload): the shell starts with them, dormant
   */
  readonly saved: ReadonlyArray<SavedTab>
  /**
   * The tab shown: a live one while `active`, `null` while `idle`
   */
  readonly activeTabId?: string | null
}

/**
 * A tab of the shell:
 * - live: its actor runs, with its diagram;
 * - dormant: only what was saved of it, until it is shown the first time (then it wakes up, live).
 */
export type ShellTab =
  | { readonly id: string; readonly actor: TabActorRef; readonly dormant: null }
  | { readonly id: string; readonly actor: null; readonly dormant: SavedTab }

export interface ShellContext extends Omit<ShellInput, 'saved'> {
  /**
   * The tabs, in the order of the tab bar. The live ones are children of the shell.
   */
  readonly tabs: ReadonlyArray<ShellTab>
  /**
   * The tab shown: a live one while `active`, `null` while `idle`
   */
  readonly activeTabId: string | null
  /**
   * The tab the layout follows, with {@link activeTabLink}: the active one, once it is live
   */
  readonly followedTabId: string | null
}

export type ShellEvents =
  /**
   * The URL shows a tab: `tabId` (its `tab` search parameter), in this project, on this view.
   * Creates the tab if there is none with this id, wakes it up if it is dormant.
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
   * The layout (see {@link DockState}): from the UI, and from the active tab through {@link activeTabLink}
   */
  | DockEvent

const selectTabLayout = (snapshot: TabSnapshot): TabLayout => ({
  walkthrough: selectIsWalkthrough(snapshot),
  leftOpen: selectLeftDockOpen(snapshot),
  inspectorHidden: selectInspectorHidden(snapshot),
})

/**
 * The layout follows the active tab: its walkthrough, its left dock, whether it hides the inspector,
 * and what it asks of the layout (the inspector, the search). The shell runs one for the active tab.
 */
export const activeTabLink = fromCallback<DockEvent, { tab: TabActorRef }>(({ input: { tab }, sendBack }) => {
  const follow = (layout: TabLayout) => sendBack({ type: 'dock.followTab', layout } satisfies DockEvent)
  follow(selectTabLayout(tab.getSnapshot()))
  const subscriptions = [
    tab.select(selectTabLayout, shallowEqual).subscribe(follow),
    tab.on('inspector.requested', () => sendBack({ type: 'dock.peekRight' } satisfies DockEvent)),
    tab.on('inspector.dismissed', () => sendBack({ type: 'dock.dismissRight' } satisfies DockEvent)),
    tab.on(
      'search.requested',
      ({ search }) => sendBack({ type: 'dock.openSearch', request: search } satisfies DockEvent),
    ),
  ]
  return () => {
    for (const subscription of subscriptions) {
      subscription.unsubscribe()
    }
  }
})

const machine = setup({
  types: {
    context: {} as ShellContext,
    input: {} as ShellInput,
    events: {} as ShellEvents,
  },
  actors: {
    tab: tabMachine,
    activeTabLink,
  },
})

const linkId = (tabId: string) => `activeTabLink:${tabId}`

const isDockEvent = (event: ShellEvents): event is DockEvent => event.type.startsWith('dock.')

/**
 * Applies a `dock.*` event to the layout. If the area the diagrams fit into changes, the open tabs
 * and the ones to come get the new padding.
 */
const updateDock = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    if (!isDockEvent(event)) {
      return
    }
    const dock = reduceDock(context.dock, event)
    if (dock === context.dock) {
      return
    }
    const padding = selectFitPadding(dock)
    if (shallowEqual(padding, selectFitPadding(context.dock))) {
      enqueue.assign({ dock })
      return
    }
    enqueue.assign({ dock, diagramInput: { ...context.diagramInput, fitViewPadding: padding } })
    for (const { actor } of context.tabs) {
      if (actor) {
        enqueue.sendTo(actor, { type: 'fitPadding.changed', padding })
      }
    }
  })

/**
 * The layout follows the active tab (see {@link activeTabLink}); another tab: the inspector that floated
 * over the one left goes
 */
const followActiveTab = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    const tabId = findLiveTab(context, context.activeTabId)?.id ?? null
    if (tabId === context.followedTabId) {
      return
    }
    if (context.followedTabId !== null) {
      enqueue.stopChild(linkId(context.followedTabId))
      enqueue.raise({ type: 'dock.dismissRight' })
    }
    const tab = findLiveTab(context, tabId)
    if (tab) {
      enqueue.spawnChild('activeTabLink', { id: linkId(tab.id), input: { tab } })
    }
    enqueue.assign({ followedTabId: tabId })
  })

const findLiveTab = (context: ShellContext, tabId: string | null): TabActorRef | null =>
  context.tabs.find(t => t.id === tabId)?.actor ?? null

/**
 * The tab to show when `tabId` closes: the last live one of the others, else the last of them
 */
export function tabAfterClose(tabs: ReadonlyArray<ShellTab>, tabId: string): ShellTab | null {
  const others = tabs.filter(t => t.id !== tabId)
  return others.findLast(t => t.actor !== null) ?? others.at(-1) ?? null
}

/**
 * Shows the tab of the URL: creates it, wakes it up, moves it to its view,
 * or gives it a new diagram in another project
 */
const showUrlTab = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, 'url.changed')
    const { tabId, projectId, view } = event
    const slot = context.tabs.find(t => t.id === tabId)
    // A diagram is a root actor of its own system (see `TabContext.diagram`): created here, owned by the tab
    const createDiagram = (dynamicViewVariant = event.dynamicViewVariant) =>
      createDiagramActor({
        logic: context.diagramLogic,
        projectId,
        view,
        input: dynamicViewVariant ? { ...context.diagramInput, dynamicViewVariant } : context.diagramInput,
      })

    if (!slot) {
      const active = findLiveTab(context, context.activeTabId)
      // The dock as the user keeps it in the tab opened from, without what a walkthrough did to it
      const leftOpen = active ? selectLeftDockPreferredOpen(active.getSnapshot()) : context.dock.left.open
      const diagram = createDiagram()
      enqueue.assign(({ spawn }) => ({
        tabs: [
          ...context.tabs,
          {
            id: tabId,
            actor: spawn('tab', { id: tabId, input: { id: tabId, projectId, view, diagram, leftOpen } }),
            dormant: null,
          },
        ],
      }))
    } else if (slot.dormant) {
      // Wakes up where it was saved, or where the URL moved it (then its saved diagram state does not apply)
      const saved = slot.dormant
      const sameView = saved.projectId === projectId && saved.viewId === view.id
      const restore = sameView ? saved.diagram : null
      const diagram = createDiagram(restore?.dynamicViewVariant)
      enqueue.assign(({ spawn }) => ({
        tabs: context.tabs.map(t =>
          t.id === tabId
            ? {
              id: tabId,
              actor: spawn('tab', {
                id: tabId,
                input: {
                  id: tabId,
                  projectId,
                  view,
                  diagram,
                  leftOpen: saved.leftOpen,
                  restore,
                  ...sameView && {
                    inspector: saved.inspector,
                    relationships: saved.relationships,
                    relationshipDetails: saved.relationshipDetails,
                  },
                },
              }),
              dormant: null,
            }
            : t
        ),
      }))
    } else if (slot.actor.getSnapshot().context.projectId !== projectId) {
      const diagram = createDiagram()
      enqueue.sendTo(slot.actor, { type: 'project.changed', projectId, view, diagram })
      if (event.dynamicViewVariant) {
        enqueue.sendTo(diagram, { type: 'switch.dynamicViewVariant', variant: event.dynamicViewVariant })
      }
    } else {
      enqueue.sendTo(slot.actor, { type: 'view.changed', view })
    }
    if (context.activeTabId !== tabId) {
      enqueue.assign({ activeTabId: tabId })
    }
  })

/**
 * Removes a tab, stopping it if it is live; if it was the active one, {@link tabAfterClose} becomes active
 * if it is live (a dormant one wakes up when the URL comes to it)
 */
const closeTab = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, 'tab.close')
    const slot = context.tabs.find(t => t.id === event.tabId)
    if (!slot) {
      return
    }
    if (slot.actor) {
      enqueue.stopChild(slot.actor)
    }
    const activeTabId = context.activeTabId === slot.id
      ? (tabAfterClose(context.tabs, slot.id)?.actor?.id ?? null)
      : context.activeTabId
    enqueue.assign({
      tabs: context.tabs.filter(t => t !== slot),
      activeTabId,
    })
  })

/**
 * The docking shell: the tabs, each an actor of its own ({@link tabMachine}) with its diagram and left dock,
 * the one shown, and the layout around it (the docks, the search: {@link DockState}), which follows the tab shown.
 *
 * - `idle`: no tab shown;
 * - `active`: a tab is shown, always a live one.
 *
 * The URL tells which tab to show, and where it is (project and view): the shell follows it with `url.changed`,
 * creating the tab if needed, so the tabs come back from the URL. A tab moved to another project gets a new diagram.
 * Saved tabs come back dormant, and wake up when shown.
 * Stopping the shell stops the tabs, and the diagrams with them.
 */
export const shellMachine = machine.createMachine({
  id: 'shell',
  context: ({ input: { saved, ...input } }) => ({
    ...input,
    diagramInput: { ...input.diagramInput, fitViewPadding: selectFitPadding(input.dock) },
    tabs: saved.map(dormant => ({ id: dormant.id, actor: null, dormant })),
    activeTabId: input.activeTabId && saved.some(t => t.id === input.activeTabId) ? input.activeTabId : null,
    followedTabId: null,
  }),
  on: {
    'dock.*': {
      actions: updateDock(),
    },
  },
  initial: 'idle',
  states: {
    idle: {
      on: {
        'url.changed': {
          target: 'active',
          actions: [showUrlTab(), followActiveTab()],
        },
        'tab.close': {
          actions: closeTab(),
        },
      },
    },
    active: {
      on: {
        'url.changed': {
          actions: [showUrlTab(), followActiveTab()],
        },
        'tab.close': [
          {
            // The active tab closes and no live tab is left to show
            guard: ({ context, event }) =>
              event.tabId === context.activeTabId && !tabAfterClose(context.tabs, event.tabId)?.actor,
            target: 'idle',
            actions: [closeTab(), followActiveTab()],
          },
          {
            actions: [closeTab(), followActiveTab()],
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
  return snapshot.matches('active') ? findLiveTab(snapshot.context, snapshot.context.activeTabId) : null
}

/**
 * The tabs to save: the live ones as they are now, the dormant ones as they were saved
 */
export function selectSavedTabs(snapshot: ShellSnapshot): SavedTab[] {
  return snapshot.context.tabs.map(t => t.actor ? selectSavedTab(t.actor.getSnapshot()) : t.dormant)
}
