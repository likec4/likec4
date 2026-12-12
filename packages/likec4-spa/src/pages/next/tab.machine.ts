import type { DiagramView, ViewId } from '@likec4/core/types'
import type { DiagramActorRef } from '@likec4/diagram'
import type { ActorRefFrom, AnyEventObject, SnapshotFrom } from 'xstate'
import { assign, fromCallback, setup } from 'xstate'

/**
 * Creates and starts a diagram actor for a view
 */
export type CreateDiagram = (view: DiagramView) => DiagramActorRef

/**
 * The diagram of a tab. A diagram actor is a root of its own system: it registers system-wide ids
 * (`diagram`, `overlays`...), two of them cannot share a system, so it cannot be a child.
 * This child stands for it: creates it, tells the tab what it emits, and stops it when the tab stops.
 */
export function diagramHost(createDiagram: CreateDiagram) {
  return fromCallback<AnyEventObject, { view: DiagramView }>(({ input, sendBack }) => {
    const diagram = createDiagram(input.view)
    sendBack({ type: 'diagram.created', diagram })
    const subscriptions = [
      diagram.on('walkthroughStarted', () => sendBack({ type: 'diagram.walkthroughStarted' })),
      diagram.on('walkthroughStopped', () => sendBack({ type: 'diagram.walkthroughStopped' })),
    ]
    return () => {
      for (const subscription of subscriptions) {
        subscription.unsubscribe()
      }
      diagram.stop()
    }
  })
}

export interface TabInput {
  readonly id: string
  /**
   * The view the tab opens with
   */
  readonly view: DiagramView
  /**
   * Whether the left dock starts open
   */
  readonly leftOpen: boolean
}

export interface TabContext {
  readonly id: string
  /**
   * The view the tab opened with: the diagram is created with it
   */
  readonly initialView: DiagramView
  /**
   * The view shown in the tab (the URL shows the active tab's)
   */
  readonly viewId: ViewId
  /**
   * The diagram actor, once created
   */
  readonly diagram: DiagramActorRef | null
  /**
   * The left dock of the tab: whether it is open, and whether it was before a walkthrough opened it
   * (to put it back when the walkthrough ends). Its width is the same for all tabs, the layout's.
   */
  readonly leftDock: {
    readonly open: boolean
    readonly restoreOpen: boolean
  }
}

export type TabEvents =
  /**
   * The tab navigated to another view
   */
  | { type: 'view.changed'; viewId: ViewId }
  /**
   * From the diagram host
   */
  | { type: 'diagram.created'; diagram: DiagramActorRef }
  | { type: 'diagram.walkthroughStarted' }
  | { type: 'diagram.walkthroughStopped' }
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
      diagram: 'diagram'
    },
  },
  actors: {
    diagram: diagramHost(() => {
      throw new Error('No diagram: create the shell with createShellLogic')
    }),
  },
})

/**
 * An open view, a child of the shell. Stopping it stops its diagram.
 *
 * Two regions:
 * - `diagram`: invokes the {@link diagramHost}, which creates the diagram actor when the tab starts;
 * - `leftDock`: whether the left dock is open and what it shows, the views or the steps of a walkthrough.
 *   A walkthrough opens the dock and shows its steps; the user may switch to the views and back while it runs.
 *   When it ends the dock shows the views and is put back as it was before.
 */
export const tabMachine = machine.createMachine({
  id: 'tab',
  context: ({ input }) => ({
    id: input.id,
    initialView: input.view,
    viewId: input.view.id,
    diagram: null,
    leftDock: { open: input.leftOpen, restoreOpen: input.leftOpen },
  }),
  on: {
    'view.changed': {
      guard: ({ context, event }) => context.viewId !== event.viewId,
      actions: assign({ viewId: ({ event }) => event.viewId }),
    },
  },
  type: 'parallel',
  states: {
    diagram: {
      // A parallel region is active as long as the tab: the host lives (and the diagram with it) until the tab stops
      invoke: {
        id: 'diagram',
        src: 'diagram',
        input: ({ context }) => ({ view: context.initialView }),
      },
      initial: 'creating',
      states: {
        creating: {
          on: {
            'diagram.created': {
              target: 'ready',
              actions: assign({ diagram: ({ event }) => event.diagram }),
            },
          },
        },
        ready: {},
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
 * The tab with the diagram host given
 */
export function provideDiagram(createDiagram: CreateDiagram): typeof tabMachine {
  return tabMachine.provide({ actors: { diagram: diagramHost(createDiagram) } })
}

/**
 * The diagram of the tab, `null` until created
 */
export function selectTabDiagram(snapshot: TabSnapshot): DiagramActorRef | null {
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
