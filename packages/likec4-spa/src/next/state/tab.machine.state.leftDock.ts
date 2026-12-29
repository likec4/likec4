import { assign } from 'xstate'
import { machine } from './tab.machine.setup'

/**
 * Opens the left dock for what the diagram does (a walkthrough, a comparison), keeping how it was
 */
const openLeftDock = () =>
  machine.assign({
    leftDock: ({ context }) => ({ open: true, restoreOpen: context.leftDock.open }),
  })

/**
 * Puts the left dock back as it was before {@link openLeftDock}
 */
const restoreLeftDock = () =>
  machine.assign({
    leftDock: ({ context }) => ({ ...context.leftDock, open: context.leftDock.restoreOpen }),
  })

/**
 * The left dock state configuration
 */
export const leftDock = machine.createStateConfig({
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
        'diagram.comparingStarted': 'comparing',
      },
      // comes back here from a walkthrough (a comparison of layouts) too
      always: {
        guard: ({ context }) => context.diff !== null,
        target: 'diff',
      },
    },
    diff: {
      entry: openLeftDock(),
      exit: restoreLeftDock(),
      on: {
        // on the views the diff does not change
        'diagram.walkthroughStarted': 'walkthrough',
        'diagram.comparingStarted': 'comparing',
      },
      always: {
        guard: ({ context }) => context.diff === null,
        target: 'views',
      },
      initial: 'changes',
      states: {
        changes: {
          on: {
            'leftDock.showViews': 'views',
          },
        },
        views: {
          on: {
            'leftDock.showChanges': 'changes',
          },
        },
      },
    },
    walkthrough: {
      entry: openLeftDock(),
      exit: restoreLeftDock(),
      on: {
        'diagram.walkthroughStopped': 'views',
      },
    },
    // the diagram has no walkthrough while it compares
    comparing: {
      entry: openLeftDock(),
      exit: restoreLeftDock(),
      on: {
        'diagram.comparingStopped': 'views',
      },
    },
  },
})
