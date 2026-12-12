import type { ActorRefFrom, SnapshotFrom } from 'xstate'
import { assign, enqueueActions, setup } from 'xstate'

export interface LeftColumnContext {
  /**
   * Whether the left dock is open, as the layout reports it (the user may toggle it any time)
   */
  readonly dockOpen: boolean
  /**
   * Whether the dock was open before a walkthrough opened it, to put it back when it ends
   */
  readonly restoreOpen: boolean
}

export type LeftColumnEvents =
  /**
   * The active tab started or stopped a walkthrough (relayed by the shell)
   */
  | { type: 'walkthrough.changed'; active: boolean }
  /**
   * The layout opened or closed the dock
   */
  | { type: 'dock.changed'; open: boolean }
  /**
   * During a walkthrough: show the views, or the steps again
   */
  | { type: 'show.views' }
  | { type: 'show.outline' }

export type LeftColumnEmitted =
  /**
   * Asks the layout to open or close the dock
   */
  { type: 'dockRequested'; open: boolean }

const machine = setup({
  types: {
    context: {} as LeftColumnContext,
    events: {} as LeftColumnEvents,
    emitted: {} as LeftColumnEmitted,
  },
  guards: {
    'walkthrough started': ({ event }) => event.type === 'walkthrough.changed' && event.active,
    'walkthrough stopped': ({ event }) => event.type === 'walkthrough.changed' && !event.active,
  },
})

/**
 * What the left dock shows: the views of the project, or the outline of a walkthrough.
 *
 * A walkthrough opens the dock and shows its steps; the user may switch to the views and back
 * while it runs. When it ends the dock shows the views and goes back to how it was before.
 * The dock itself belongs to the layout: this actor asks with `dockRequested`, and hears with `dock.changed`.
 */
export const leftColumnMachine = machine.createMachine({
  id: 'leftColumn',
  context: {
    dockOpen: false,
    restoreOpen: false,
  },
  on: {
    'dock.changed': {
      actions: assign({ dockOpen: ({ event }) => event.open }),
    },
  },
  initial: 'views',
  states: {
    views: {
      on: {
        'walkthrough.changed': {
          guard: 'walkthrough started',
          target: 'walkthrough',
        },
      },
    },
    walkthrough: {
      entry: [
        assign({ restoreOpen: ({ context }) => context.dockOpen }),
        enqueueActions(({ context, enqueue }) => {
          if (!context.dockOpen) {
            enqueue.emit({ type: 'dockRequested', open: true })
          }
        }),
      ],
      exit: enqueueActions(({ context, enqueue }) => {
        if (context.dockOpen !== context.restoreOpen) {
          enqueue.emit({ type: 'dockRequested', open: context.restoreOpen })
        }
      }),
      on: {
        'walkthrough.changed': {
          guard: 'walkthrough stopped',
          target: 'views',
        },
      },
      initial: 'outline',
      states: {
        outline: {
          on: {
            'show.views': 'views',
          },
        },
        views: {
          on: {
            'show.outline': 'outline',
          },
        },
      },
    },
  },
})

export type LeftColumnActorRef = ActorRefFrom<typeof leftColumnMachine>
export type LeftColumnSnapshot = SnapshotFrom<typeof leftColumnMachine>

/**
 * What the dock shows
 */
export function selectLeftColumnMode(snapshot: LeftColumnSnapshot): 'views' | 'outline' {
  return snapshot.matches({ walkthrough: 'outline' }) ? 'outline' : 'views'
}

/**
 * A walkthrough runs in the active tab
 */
export function selectIsWalkthrough(snapshot: LeftColumnSnapshot): boolean {
  return snapshot.matches('walkthrough')
}
