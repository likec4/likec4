import type { DiagramView, DynamicViewDisplayVariant, Fqn, ProjectId, ViewId } from '@likec4/core/types'
import type { DockedInspectorMode, TabDiff, TabInput } from './tab.machine.setup'
import type { ElementSubject, ExpandedElement, SavedTab } from './tab.state'
import { nonexhaustive } from '@likec4/core'
import {
  type DiagramActorInput,
  type useDiagramActorLogic,
  type ViewPaddings,
  startDiagramActor,
} from '@likec4/diagram'
import { shallowEqual } from 'fast-equals'
import { isString } from 'remeda'
import { type ActorRefFrom, type SnapshotFrom, assertEvent, fromCallback, setup } from 'xstate'
import { type DockEvent, type DockState, type TabLayout, reduceDock, selectFitPadding } from './dock'
import { newTabId } from './navigation'
import { type TabToShare, captureTabToShare } from './shared-tab'
import { type TabActorRef, type TabSnapshot, tabMachine } from './tab.machine'
import {
  selectInspectorMode,
  selectInspectorPinned,
  selectIsWalkthrough,
  selectLeftDockOpen,
  selectLeftDockPreferredOpen,
  selectSavedTab,
} from './tab.selectors'
import { expandedSubject } from './tab.state'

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

export interface ShellContext extends Omit<ShellInput, 'saved' | 'activeTabId'> {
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
  /**
   * A tab opened with `navigateTo.newtab`, until the URL comes to it
   */
  readonly openedTabId: string | null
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
    /**
     * The model diff selected in the project, if any: `view` may be its compare view
     */
    diff?: TabDiff | null | undefined
    dynamicViewVariant?: DynamicViewDisplayVariant | undefined
    /**
     * What the URL has the inspector of the tab expanded on (see `ExpandedSearch`)
     */
    expandedElement?: ExpandedElement | null | undefined
  }
  /**
   * A dormant tab for the URL to show: one saved while the shell runs (a shared link opened in it) comes last
   * in the tab bar, one the shell has is replaced. A live tab stays as it is
   */
  | { type: 'tab.put'; tab: SavedTab }
  | { type: 'tab.close'; tabId: string }
  /**
   * Navigate and change the URL
   */
  | { type: 'navigateTo'; params: NavigateToParams; tab?: never }
  | { type: 'navigateTo'; params?: never; tab: ShellTab | string }
  | { type: 'navigateTo.newtab'; params: NavigateToNewTab }
  /**
   * The layout (see {@link DockState}): from the UI, and from the active tab through {@link activeTabLink}
   */
  | DockEvent

const selectTabLayout = (snapshot: TabSnapshot): TabLayout => ({
  walkthrough: selectIsWalkthrough(snapshot),
  leftOpen: selectLeftDockOpen(snapshot),
  inspector: selectInspectorMode(snapshot),
  inspectorPinned: selectInspectorPinned(snapshot),
})

type ActiveTabLinkInput = {
  tab: TabActorRef
  fitViewPadding: ViewPaddings
}

/**
 * The layout follows the active tab: its walkthrough, its left dock, its inspector,
 * and what it asks of the shell (the search, its URL). The shell runs one for the active tab.
 */
export const activeTabLink = fromCallback(({ input, sendBack }: {
  input: ActiveTabLinkInput
  sendBack: (event: ShellEvents) => void
}) => {
  const tab = input.tab
  const snapshot = tab.getSnapshot()
  const follow = (layout: TabLayout) => sendBack({ type: 'dock.followTab', layout })
  follow(selectTabLayout(snapshot))
  const subscriptions = [
    tab.select(selectTabLayout, shallowEqual).subscribe(follow),
    tab.on(
      'search.requested',
      ({ search }) => sendBack({ type: 'dock.openSearch', request: search }),
    ),
    tab.on('navigateTo', ({ params }) => sendBack({ type: 'navigateTo', params })),
  ]

  // We opened a new tab, so the diagram needs to be resized to fit the new content
  // Immediately fit the diagram with the new padding
  tab.send({ type: 'fitPadding.changed', padding: input.fitViewPadding, immediate: true })

  return () => {
    for (const subscription of subscriptions) {
      subscription.unsubscribe()
    }
  }
})

export type NavigateToParams = {
  /**
   * If provided, switches to the tab with this ID.
   * If not provided, creates a new tab.
   */
  tabId?: string | undefined
  projectId: ProjectId
  viewId: ViewId
  dynamicViewVariant?: DynamicViewDisplayVariant
  /**
   * What the inspector of the tab is expanded on: without it the inspector collapses
   */
  expanded?: ElementSubject | undefined
}

/**
 * Represents a request to navigate to a new tab.
 * We prepare the tab first, then navigate to it.
 */
type NavigateToNewTab = {
  tabId?: never
  projectId: ProjectId
  view: DiagramView
}

const machine = setup({
  types: {
    context: {} as ShellContext,
    input: {} as ShellInput,
    events: {} as ShellEvents,
    children: {} as {
      [K in `activeTabLink:${string}`]: 'activeTabLink'
    },
  },
  actors: {
    tab: tabMachine,
    activeTabLink,
  },
  guards: {
    'hasActiveTab': ({ context }) => findActiveTab(context) != null,
  },
  actions: {
    navigateTo: (_context, _params: NavigateToParams) => {
      throw new Error('Must be provided')
    },
  },
})

const linkId = (tabId: string) => `activeTabLink:${tabId}` as const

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

    const activeTab = findActiveTab(context)

    const padding = selectFitPadding(dock)
    if (shallowEqual(padding, selectFitPadding(context.dock))) {
      enqueue.assign({ dock })
      return
    }
    enqueue.assign({ dock, diagramInput: { ...context.diagramInput, fitViewPadding: padding } })

    // Send fit padding to the active tab if it exists
    if (activeTab) {
      enqueue.sendTo(activeTab, { type: 'fitPadding.changed', padding })
    }
  })

/**
 * The layout follows the active tab (see {@link activeTabLink}); another tab: the inspector that floated
 * in the one left goes
 */
const followActiveTab = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    const activeTab = findActiveTab(context)
    const tabId = activeTab?.id ?? null
    if (tabId === context.followedTabId) {
      return
    }
    if (context.followedTabId !== null) {
      enqueue.stopChild(linkId(context.followedTabId))
      const left = findLiveTab(context, context.followedTabId)
      if (left) {
        enqueue.sendTo(left, { type: 'inspector.dismiss' })
      }
    }
    if (activeTab) {
      enqueue.spawnChild('activeTabLink', {
        id: linkId(activeTab.id),
        input: {
          tab: activeTab,
          fitViewPadding: context.diagramInput.fitViewPadding ?? selectFitPadding(context.dock),
        } satisfies ActiveTabLinkInput,
      })
    }
    enqueue.assign({ followedTabId: tabId })
  })

const findTab = (context: ShellContext, tabId: string | null): ShellTab | null =>
  tabId ? context.tabs.find(t => t.id === tabId) ?? null : null

const findLiveTab = (context: ShellContext, tabId: string | null): TabActorRef | null =>
  findTab(context, tabId)?.actor ?? null

const findActiveTab = (context: ShellContext): TabActorRef | null => findLiveTab(context, context.activeTabId)

/**
 * The tab to show when `tabId` closes: the nearest live one after it, else before it;
 * with none live, the next tab (the previous one for the last). `null` for the only tab
 */
function tabAfterClose(tabs: ReadonlyArray<ShellTab>, tabId: string): ShellTab | null {
  const indexOfClosing = tabs.findIndex(t => t.id === tabId)
  if (indexOfClosing === -1) {
    return tabs.find(t => t.actor !== null) ?? tabs.at(0) ?? null
  }
  if (tabs.length === 1) {
    return null
  }
  // Try to find a tab with actor
  // First tab after the closing tab
  for (let i = indexOfClosing + 1; i < tabs.length; i++) {
    if (tabs[i]!.actor !== null) {
      return tabs[i]!
    }
  }
  // Previous tab before the closing tab
  for (let i = indexOfClosing - 1; i >= 0; i--) {
    if (tabs[i]!.actor !== null) {
      return tabs[i]!
    }
  }
  // Fallback: return the next or previous tab
  const nextIndex = indexOfClosing < tabs.length - 1 ? indexOfClosing + 1 : indexOfClosing - 1
  return tabs.at(nextIndex) ?? null
}

/**
 * The left dock of a new tab: as the user keeps it in the active one,
 * without what a walkthrough, a comparison or a model diff did to it
 */
const leftOpenOfNewTab = (context: ShellContext): boolean => {
  const active = findActiveTab(context)
  return active ? selectLeftDockPreferredOpen(active.getSnapshot()) : context.dock.left.open
}

/**
 * How the inspector of a tab starts: pinned, if the user keeps it so in the active tab (in the last visit,
 * with no tab yet). Else a new tab opened beside another one shows it floating, for what it opens with;
 * the first tab and a tab woken up have it closed
 */
const inspectorOfTab = (context: ShellContext, isNew: boolean): DockedInspectorMode => {
  const active = findActiveTab(context)
  const pinned = (active ? selectInspectorPinned(active.getSnapshot()) : null) ?? context.dock.right.pinned
  switch (true) {
    case pinned:
      return 'pinned'
    case isNew && active !== null:
      return 'peek'
    default:
      return 'closed'
  }
}

/**
 * Keeps the main tab the first one, wherever it was opened
 */
const mainTabFirst = () =>
  machine.assign(({ context: { tabs } }) => {
    const mainIndex = tabs.findIndex(t => t.id === DEFAULT_TAB_ID)
    if (mainIndex <= 0) {
      return { tabs }
    }
    const nextTabs = [...tabs]
    const mainTab = nextTabs.splice(mainIndex, 1)
    return {
      tabs: [...mainTab, ...nextTabs],
    }
  })

/**
 * Shows the tab of the URL: creates it, wakes it up, moves it to its view,
 * or gives it a new diagram in another project
 */
const showUrlTab = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, 'url.changed')
    const { tabId, projectId, view, diff } = event
    const expandedElement = event.expandedElement ?? null
    const slot = findTab(context, tabId)
    // A diagram is a root actor of its own system (see `TabContext.diagram`): created here, owned by the tab
    const createDiagram = (dynamicViewVariant = event.dynamicViewVariant) =>
      startDiagramActor({
        logic: context.diagramLogic,
        projectId,
        view,
        input: dynamicViewVariant ? { ...context.diagramInput, dynamicViewVariant } : context.diagramInput,
      })

    if (!slot) {
      const diagram = createDiagram()
      const tabInput: TabInput = {
        id: tabId,
        projectId,
        view,
        diff,
        diagram,
        expandedElement,
        leftOpen: leftOpenOfNewTab(context),
        inspectorStartsAs: inspectorOfTab(context, true),
      }
      enqueue.assign(({ context, spawn }) => ({
        tabs: [
          ...context.tabs,
          {
            id: tabId,
            actor: spawn('tab', { id: tabId, input: tabInput }),
            dormant: null,
          },
        ],
      }))
      if (tabId === DEFAULT_TAB_ID) {
        enqueue(mainTabFirst())
      }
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
                  diff,
                  diagram,
                  // as the URL has it: it wakes the tab up
                  expandedElement,
                  leftOpen: saved.leftOpen,
                  restore,
                  ...sameView && {
                    inspector: saved.inspector,
                    relationships: saved.relationships,
                    relationshipDetails: saved.relationshipDetails,
                  },
                  inspectorStartsAs: (sameView ? saved.link?.inspector : undefined) ?? inspectorOfTab(context, false),
                },
              }),
              dormant: null,
            }
            : t
        ),
      }))
      if (tabId === DEFAULT_TAB_ID) {
        enqueue(mainTabFirst())
      }
    } else if (slot.actor.getSnapshot().context.projectId !== projectId) {
      const diagram = createDiagram()
      enqueue.sendTo(slot.actor, { type: 'project.changed', projectId, view, diff, diagram })
      enqueue.sendTo(slot.actor, { type: 'expandedElement.changed', element: expandedElement })
    } else {
      enqueue.sendTo(slot.actor, { type: 'view.changed', view, diff })
      enqueue.sendTo(slot.actor, { type: 'expandedElement.changed', element: expandedElement })
    }
    if (context.activeTabId !== tabId || context.openedTabId !== null) {
      enqueue.assign({ activeTabId: tabId, openedTabId: null })
    }
  })

/**
 * Adds a dormant tab, or puts it in place of the dormant one with its id
 */
const putTab = () =>
  machine.assign({
    tabs: ({ context, event }) => {
      assertEvent(event, 'tab.put')
      const put: ShellTab = { id: event.tab.id, actor: null, dormant: event.tab }
      return findTab(context, put.id)
        ? context.tabs.map(t => t.id === put.id && t.dormant ? put : t)
        : [...context.tabs, put]
    },
  })

/**
 * Removes a tab, stopping it if it is live. The active one first asks the URL to go to {@link tabAfterClose},
 * and stays until the layout has left it: its diagram is on the screen till then. The last tab does not close.
 */
const closeTab = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, 'tab.close')
    const slot = context.tabs.find(t => t.id === event.tabId)
    if (!slot) {
      return
    }
    // If closing active tab, ask navigator to switch to the next tab
    if (context.activeTabId === slot.id) {
      const nextTab = tabAfterClose(context.tabs, slot.id)
      if (!nextTab) {
        console.error('No next tab found after closing tab', slot.id)
        return
      }
      enqueue({
        type: 'navigateTo',
        params: navigateToParams(nextTab),
      })
      enqueue.assign({ activeTabId: null })
    }

    if (context.followedTabId === slot.id) {
      // Re-raise tab.close after navigation to actually close the tab
      enqueue.raise({
        type: 'tab.close',
        tabId: slot.id,
      }, {
        delay: 100,
      })
      return
    }

    enqueue.assign({
      tabs: context.tabs.filter(t => t !== slot),
    })
    if (slot.actor) {
      enqueue.stopChild(slot.actor)
    }
  })

const navigateToParams = (tab: ShellTab): NavigateToParams => {
  if (tab.actor) {
    const { id, diagram, expandedElement } = tab.actor.getSnapshot().context
    // the URL of a dynamic view says how the tab draws it (see `DynamicViewVariantInUrl`)
    const { dynamicViewVariant, view, projectId } = diagram.getSnapshot().context
    return {
      tabId: id,
      projectId,
      viewId: view.id,
      ...view._type === 'dynamic' && { dynamicViewVariant },
      ...expandedElement && { expanded: expandedSubject(expandedElement) },
    }
  }
  return {
    tabId: tab.id,
    projectId: tab.dormant.projectId,
    viewId: tab.dormant.viewId,
    ...tab.dormant.expandedElement && { expanded: expandedSubject(tab.dormant.expandedElement) },
  }
}

/**
 * Changes the URL, through the `navigateTo` action the host provides: to a tab, as it is now,
 * or to a view (in a new tab, unless the tab is given). The shell then follows the URL (see {@link showUrlTab})
 */
const navigateTo = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, 'navigateTo')

    let params: NavigateToParams
    // Navigate to a specific tab
    if ('tab' in event) {
      const tab = isString(event.tab) ? findTab(context, event.tab) : event.tab
      if (!tab) {
        console.error('Tab not found', event.tab)
        return
      }
      params = navigateToParams(tab)
    } else if ('params' in event) {
      params = event.params
    } else {
      return nonexhaustive(event)
    }

    enqueue({
      type: 'navigateTo',
      params,
    })
  })

/**
 * Creates a tab in the background, with its diagram on the view, then changes the URL to it:
 * the tab is shown at once when the shell follows the URL (see {@link showUrlTab})
 */
const navigateNewTab = () =>
  machine.enqueueActions(({ context, event, enqueue }) => {
    assertEvent(event, 'navigateTo.newtab')

    const { view, projectId } = event.params
    const tabId = newTabId()
    const tabInput: TabInput = {
      id: tabId,
      projectId,
      view,
      diff: null,
      diagram: startDiagramActor({
        logic: context.diagramLogic,
        projectId,
        view,
        // the URL of a new tab does not say how it draws a dynamic view: the default
        input: { ...context.diagramInput, dynamicViewVariant: 'sequence' },
      }),
      leftOpen: leftOpenOfNewTab(context),
      inspectorStartsAs: inspectorOfTab(context, true),
    }
    enqueue.assign(({ context: ctx, spawn }) => ({
      tabs: [
        ...ctx.tabs,
        {
          id: tabId,
          actor: spawn('tab', { id: tabId, input: tabInput }),
          dormant: null,
        },
      ],
      openedTabId: tabId,
    }))

    enqueue({
      type: 'navigateTo',
      params: { tabId, projectId, viewId: view.id },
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
 * The element the inspector is expanded on comes from the URL too: a tab keeps it, and its URL has it again
 * when the tab is shown.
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
    openedTabId: null,
  }),
  on: {
    'dock.*': {
      actions: updateDock(),
    },
    'tab.put': {
      actions: putTab(),
    },
    'navigateTo.newtab': {
      actions: navigateNewTab(),
    },
    'navigateTo': {
      actions: navigateTo(),
    },
  },
  initial: 'decide',
  states: {
    decide: {
      always: [
        {
          guard: 'hasActiveTab',
          actions: followActiveTab(),
          target: 'active',
        },
        {
          target: 'idle',
        },
      ],
    },
    idle: {
      entry: machine.enqueueActions(({ context, enqueue }) => {
        if (context.followedTabId !== null) {
          enqueue.stopChild(linkId(context.followedTabId))
          enqueue.assign({ followedTabId: null })
        }
      }),
      on: {
        'url.changed': {
          actions: showUrlTab(),
          target: 'decide',
        },
        'tab.close': {
          actions: closeTab(),
        },
      },
    },
    active: {
      on: {
        'url.changed': {
          actions: showUrlTab(),
          target: 'decide',
        },
        'tab.close': {
          actions: closeTab(),
        },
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
  return snapshot.matches('active') ? findActiveTab(snapshot.context) : null
}

/**
 * The tabs to save: the live ones as they are now, the dormant ones as they were saved
 */
export function selectSavedTabs(snapshot: Pick<ShellSnapshot, 'context'>): SavedTab[] {
  return snapshot.context.tabs.map(t => t.actor ? selectSavedTab(t.actor.getSnapshot()) : t.dormant)
}

/**
 * The tab shown, as it is now, saved to share it (see `encodeSharedTab`). `null` while the shell is `idle`.
 * The model diff is not of the shell but of the project: it is not in the link of the tab
 */
export function selectTabToShare(snapshot: ShellSnapshot): TabToShare | null {
  const tab = selectActiveTab(snapshot)
  return tab && captureTabToShare(tab.getSnapshot(), snapshot.context.dock)
}
