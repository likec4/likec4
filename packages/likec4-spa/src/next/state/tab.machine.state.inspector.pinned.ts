import type { TabContext } from './tab.machine.setup'
import { machine } from './tab.machine.setup'

/** The relationships browser or the relationship details cover the diagram (what their region keeps of them) */
const isCovered = ({ context }: { context: TabContext }): boolean =>
  context.relationships !== null || context.relationshipDetails !== null

/**
 * The inspector is a column the diagram fits beside, until the user closes it.
 *
 * - `shown`;
 * - `hiddenByWalkthrough`, `hiddenByRelationships`: a walkthrough runs, or the relationships cover the diagram.
 *   It is put away (see `selectInspectorMode`) and comes back when they end; its toggle shows it meanwhile,
 *   as the user asks for it.
 */
export const pinned = machine.createStateConfig({
  initial: 'shown',
  entry: machine.assign({ inspector: ({ context }) => ({ ...context.inspector, shownAs: 'pinned' as const }) }),
  on: {
    'inspector.toggle': 'closed',
  },
  states: {
    shown: {
      // the tab starts with the relationships open
      always: {
        guard: isCovered,
        target: 'hiddenByRelationships',
      },
      on: {
        'diagram.walkthroughStarted': 'hiddenByWalkthrough',
        'diagram.openRelationshipsBrowser': 'hiddenByRelationships',
        'diagram.openRelationshipDetails': 'hiddenByRelationships',
      },
    },
    hiddenByWalkthrough: {
      on: {
        'inspector.toggle': 'shown',
        // the relationships may have opened over the walkthrough
        'diagram.walkthroughStopped': [
          { guard: isCovered, target: 'hiddenByRelationships' },
          { target: 'shown' },
        ],
      },
    },
    hiddenByRelationships: {
      // both closed, whatever closed them
      always: {
        guard: ({ context }) => !isCovered({ context }),
        target: 'shown',
      },
      on: {
        'inspector.toggle': 'shown',
        // a walkthrough closes the relationships
        'diagram.walkthroughStarted': 'hiddenByWalkthrough',
      },
    },
  },
})
