import type { DiagramView, Fqn, ProjectId } from '@likec4/core/types'
import type { DiagramActorRef, ViewPaddings } from '@likec4/diagram'
import type { ActorRefFrom, AnyEventObject, SnapshotFrom } from 'xstate'
import type { DiagramTabState, InspectorSubject, SavedTab } from './tab.state'
import { assign, enqueueActions, fromCallback, raise, setup } from 'xstate'
import { captureDiagramState, InspectViewSubject, replayDiagramState } from './tab.state'

/**
 * Hears the diagram of a tab and tells the tab what it emits. Owns the diagram: stops it when the tab stops.
 */
export const diagramLink = fromCallback<AnyEventObject, { diagram: DiagramActorRef }>(
  ({ input: { diagram }, sendBack }) => {
    const subscriptions = [
      diagram.on('walkthroughStarted', () => sendBack({ type: 'diagram.walkthroughStarted' })),
      diagram.on('walkthroughStopped', () => sendBack({ type: 'diagram.walkthroughStopped' })),
      diagram.on('initialized', () => sendBack({ type: 'diagram.initialized' })),
      // a node of a deployment view may stand for no element: then the inspector shows the view
      diagram.on('nodeClick', ({ node }) => sendBack({ type: 'diagram.nodeClick', fqn: node.modelRef ?? null })),
      diagram.on('paneClick', () => sendBack({ type: 'diagram.paneClick' })),
    ]
    return () => {
      for (const subscription of subscriptions) {
        subscription.unsubscribe()
      }
      diagram.stop()
    }
  },
)

export interface TabInput {
  readonly id: string
  readonly projectId: ProjectId
  /**
   * The view the tab opens with
   */
  readonly view: DiagramView
  /**
   * The diagram actor of the tab, created by the shell; the tab owns it from here on
   */
  readonly diagram: DiagramActorRef
  /**
   * Whether the left dock starts open
   */
  readonly leftOpen: boolean
  /**
   * A saved state to put back on the diagram once it is ready (a tab woken from the saved ones)
   */
  readonly restore?: DiagramTabState | null | undefined
  /**
   * What the inspector starts with (the view, if not given)
   */
  readonly inspector?: InspectorSubject | undefined
}

export interface TabContext {
  readonly id: string
  /**
   * The project of the tab: its diagram is of this project
   */
  readonly projectId: ProjectId
  /**
   * The view shown in the tab, in its layout: the diagram shows this one, not the page's
   * (the page follows the URL, which the tab of the shell follows a moment later)
   */
  readonly view: DiagramView
  /**
   * The diagram actor: a root of its own system (it registers system-wide ids, `diagram`, `overlays`...,
   * so two of them cannot share one), hence not a child; the tab hears it through {@link diagramLink}
   */
  readonly diagram: DiagramActorRef
  /**
   * The left dock of the tab: whether it is open, and whether it was before a walkthrough opened it
   * (to put it back when the walkthrough ends). Its width is the same for all tabs, the layout's.
   */
  readonly leftDock: {
    readonly open: boolean
    readonly restoreOpen: boolean
  }
  /**
   * The saved state still to put back, until the diagram is ready
   */
  readonly restore: DiagramTabState | null
  /**
   * The inspector of the tab: what it shows, and what it showed before, for its "back"
   * (the subjects the user went through with the links of the inspector)
   */
  readonly inspector: {
    readonly subject: InspectorSubject
    readonly back: ReadonlyArray<InspectorSubject>
  }
}

export type TabEvents =
  /**
   * The tab navigated to another view: the tab shows it on its diagram
   */
  | { type: 'view.changed'; view: DiagramView }
  /**
   * The area the diagram fits into changed (the docks around it)
   */
  | { type: 'fitPadding.changed'; padding: ViewPaddings }
  /**
   * The tab moved to another project: a new diagram, created by the shell, replaces the old one
   */
  | { type: 'project.changed'; projectId: ProjectId; view: DiagramView; diagram: DiagramActorRef }
  /**
   * From the diagram, through {@link diagramLink}
   */
  | { type: 'diagram.walkthroughStarted' }
  | { type: 'diagram.walkthroughStopped' }
  | { type: 'diagram.initialized' }
  | { type: 'diagram.nodeClick'; fqn: Fqn | null }
  | { type: 'diagram.paneClick' }
  /**
   * A link in the inspector: shows another subject, the current one goes to the history
   */
  | { type: 'inspector.show'; subject: InspectorSubject }
  | { type: 'inspector.back' }
  /**
   * The user opens or closes the left dock
   */
  | { type: 'leftDock.toggle' }
  /**
   * During a walkthrough: the left dock shows the views, or the steps again
   */
  | { type: 'leftDock.showViews' }
  | { type: 'leftDock.showOutline' }

const machine = setup({
  types: {
    context: {} as TabContext,
    input: {} as TabInput,
    events: {} as TabEvents,
    children: {} as {
      diagramLink: 'diagramLink'
    },
  },
  actors: {
    diagramLink,
  },
})

/**
 * The inspector shows `subject`, with no history: what the diagram picked, or the view
 */
const inspect = (subject: InspectorSubject) => machine.assign({ inspector: { subject, back: [] } })

/**
 * An open view, a child of the shell, with the diagram the shell created for it. Stopping it stops the diagram.
 *
 * Three regions:
 * - `diagram`: hears the diagram ({@link diagramLink});
 * - `leftDock`: whether the left dock is open and what it shows, the views or the steps of a walkthrough.
 *   A walkthrough opens the dock and shows its steps; the user may switch to the views and back while it runs.
 *   When it ends the dock shows the views and is put back as it was before.
 * - `inspector`: what the inspector shows. A click on a node shows its element, a click on the canvas the view;
 *   links in the inspector go further, with a way back. Another view, or another project, shows the view.
 */
export const tabMachine = machine.createMachine({
  id: 'tab',
  context: ({ input }) => ({
    id: input.id,
    projectId: input.projectId,
    view: input.view,
    diagram: input.diagram,
    leftDock: { open: input.leftOpen, restoreOpen: input.leftOpen },
    restore: input.restore ?? null,
    inspector: { subject: input.inspector ?? InspectViewSubject, back: [] },
  }),
  on: {
    'view.changed': {
      // another view, or the same in another layout
      guard: ({ context, event }) => context.view !== event.view,
      actions: enqueueActions(({ context, event, enqueue }) => {
        enqueue.assign({ view: event.view })
        // another view (not the same in another layout): what the inspector showed was of the old one
        if (context.view.id !== event.view.id) {
          enqueue(inspect(InspectViewSubject))
        }
        // Nothing else feeds the diagram: the tab owns it
        context.diagram.send({
          type: 'update.view',
          view: event.view,
          projectId: context.projectId,
          source: 'external',
        })
      }),
    },
    'fitPadding.changed': {
      actions: ({ context, event }) =>
        context.diagram.send({ type: 'update.inputs', inputs: { fitViewPadding: event.padding } }),
    },
  },
  type: 'parallel',
  states: {
    diagram: {
      // A parallel region is active as long as the tab: the link lives (and the diagram with it) until the tab stops
      invoke: {
        id: 'diagramLink',
        src: 'diagramLink',
        input: ({ context }) => ({ diagram: context.diagram }),
      },
      on: {
        // The diagram is ready on its view: put the saved state back, once
        'diagram.initialized': {
          guard: ({ context }) => context.restore !== null,
          actions: enqueueActions(({ context, enqueue }) => {
            if (context.restore) {
              replayDiagramState(context.diagram, context.restore)
            }
            enqueue.assign({ restore: null })
          }),
        },
        // Re-entering the region restarts the link: the old diagram is stopped, the new one heard
        'project.changed': {
          target: 'diagram',
          reenter: true,
          actions: [
            assign(({ event }) => ({
              projectId: event.projectId,
              view: event.view,
              diagram: event.diagram,
              // saved for the old diagram
              restore: null,
            })),
            // the walkthrough of the old diagram is gone with it
            raise({ type: 'diagram.walkthroughStopped' }),
            inspect(InspectViewSubject),
          ],
        },
      },
    },
    inspector: {
      on: {
        'diagram.nodeClick': {
          actions: enqueueActions(({ event, enqueue }) => {
            enqueue(inspect(event.fqn ? { type: 'element', fqn: event.fqn } : InspectViewSubject))
          }),
        },
        'diagram.paneClick': {
          actions: inspect(InspectViewSubject),
        },
        'inspector.show': {
          actions: assign({
            inspector: ({ context, event }) => ({
              subject: event.subject,
              back: [...context.inspector.back, context.inspector.subject],
            }),
          }),
        },
        'inspector.back': {
          guard: ({ context }) => context.inspector.back.length > 0,
          actions: assign({
            inspector: ({ context }) => ({
              subject: context.inspector.back.at(-1) ?? InspectViewSubject,
              back: context.inspector.back.slice(0, -1),
            }),
          }),
        },
      },
    },
    leftDock: {
      on: {
        'leftDock.toggle': {
          actions: assign({
            leftDock: ({ context }) => ({ ...context.leftDock, open: !context.leftDock.open }),
          }),
        },
      },
      initial: 'views',
      states: {
        views: {
          on: {
            'diagram.walkthroughStarted': 'walkthrough',
          },
        },
        walkthrough: {
          entry: assign({
            leftDock: ({ context }) => ({ open: true, restoreOpen: context.leftDock.open }),
          }),
          exit: assign({
            leftDock: ({ context }) => ({ ...context.leftDock, open: context.leftDock.restoreOpen }),
          }),
          on: {
            'diagram.walkthroughStopped': 'views',
          },
          initial: 'outline',
          states: {
            outline: {
              on: {
                'leftDock.showViews': 'views',
              },
            },
            views: {
              on: {
                'leftDock.showOutline': 'outline',
              },
            },
          },
        },
      },
    },
  },
})

export type TabActorRef = ActorRefFrom<typeof tabMachine>
export type TabSnapshot = SnapshotFrom<typeof tabMachine>

/**
 * The diagram of the tab
 */
export function selectTabDiagram(snapshot: TabSnapshot): DiagramActorRef {
  return snapshot.context.diagram
}

/**
 * Whether the left dock is open
 */
export function selectLeftDockOpen(snapshot: TabSnapshot): boolean {
  return snapshot.context.leftDock.open
}

/**
 * Whether the user wants the left dock open, leaving out what a running walkthrough did to it.
 * A new tab starts with this.
 */
export function selectLeftDockPreferredOpen(snapshot: TabSnapshot): boolean {
  return snapshot.matches({ leftDock: 'walkthrough' })
    ? snapshot.context.leftDock.restoreOpen
    : snapshot.context.leftDock.open
}

/**
 * What the left dock shows
 */
export function selectLeftDockMode(snapshot: TabSnapshot): 'views' | 'outline' {
  return snapshot.matches({ leftDock: { walkthrough: 'outline' } }) ? 'outline' : 'views'
}

/**
 * A walkthrough runs in the tab
 */
export function selectIsWalkthrough(snapshot: TabSnapshot): boolean {
  return snapshot.matches({ leftDock: 'walkthrough' })
}

/**
 * The tab as it is saved: its view, its left dock, and what its diagram shows
 * (the saved state itself while it is not put back yet)
 */
export function selectSavedTab(snapshot: TabSnapshot): SavedTab {
  const { id, projectId, view, diagram, restore } = snapshot.context
  return {
    id,
    projectId,
    viewId: view.id,
    title: view.title ?? view.id,
    viewType: view._type,
    leftOpen: selectLeftDockPreferredOpen(snapshot),
    diagram: restore ?? captureDiagramState(diagram),
    inspector: snapshot.context.inspector.subject,
  }
}

/**
 * What the inspector shows, and whether it can go back
 */
export function selectInspector(snapshot: TabSnapshot): { subject: InspectorSubject; canGoBack: boolean } {
  const { subject, back } = snapshot.context.inspector
  return { subject, canGoBack: back.length > 0 }
}
