import type { ActorRefFrom, SnapshotFrom } from 'xstate'
import { assign, setup } from 'xstate'

export interface LeftColumnInput {
  /**
   * Whether the dock starts open (a new tab takes it from the tab it was opened from)
   */
  readonly open: boolean
}

export interface LeftColumnContext {
  /**
   * Whether the left dock of this tab is open
   */
  readonly open: boolean
  /**
   * Whether the dock was open before a walkthrough opened it, to put it back when it ends
   */
  readonly restoreOpen: boolean
}

export type LeftColumnEvents =
  /**
   * The diagram of the tab started or stopped a walkthrough (relayed by the shell)
   */
  | { type: 'walkthrough.changed'; active: boolean }
  /**
   * The user opens or closes the dock
   */
  | { type: 'toggle' }
  /**
   * During a walkthrough: show the views, or the steps again
   */
  | { type: 'show.views' }
  | { type: 'show.outline' }

const machine = setup({
  types: {
    context: {} as LeftColumnContext,
    input: {} as LeftColumnInput,
    events: {} as LeftColumnEvents,
  },
  guards: {
    'walkthrough started': ({ event }) => event.type === 'walkthrough.changed' && event.active,
    'walkthrough stopped': ({ event }) => event.type === 'walkthrough.changed' && !event.active,
  },
})

/**
 * The left dock of a tab: whether it is open, and what it shows (the views of the project, or the outline of a walkthrough).
 * One per tab, a child of the shell: switching tabs switches the dock with it.
 * Its width is not here, it is the same for all tabs (the layout's).
 *
 * A walkthrough opens the dock and shows its steps; the user may switch to the views and back
 * while it runs. When it ends the dock shows the views and is put back as it was before.
 */
export const leftColumnMachine = machine.createMachine({
  id: 'leftColumn',
  context: ({ input }) => ({
    open: input.open,
    restoreOpen: input.open,
  }),
  on: {
    toggle: {
      actions: assign({ open: ({ context }) => !context.open }),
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
      entry: assign({
        restoreOpen: ({ context }) => context.open,
        open: true,
      }),
      exit: assign({
        open: ({ context }) => context.restoreOpen,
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
 * Whether the dock is open
 */
export function selectLeftColumnOpen(snapshot: LeftColumnSnapshot): boolean {
  return snapshot.context.open
}

/**
 * Whether the user wants the dock open, leaving out what a running walkthrough did to it.
 * A new tab starts with this.
 */
export function selectLeftColumnPreferredOpen(snapshot: LeftColumnSnapshot): boolean {
  return snapshot.matches('walkthrough') ? snapshot.context.restoreOpen : snapshot.context.open
}

/**
 * What the dock shows
 */
export function selectLeftColumnMode(snapshot: LeftColumnSnapshot): 'views' | 'outline' {
  return snapshot.matches({ walkthrough: 'outline' }) ? 'outline' : 'views'
}

/**
 * A walkthrough runs in the tab
 */
export function selectIsWalkthrough(snapshot: LeftColumnSnapshot): boolean {
  return snapshot.matches('walkthrough')
}
