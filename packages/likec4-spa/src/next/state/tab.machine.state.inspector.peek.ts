import { and } from 'xstate'
import { machine } from './tab.machine.setup'
import { inspect } from './tab.machine.state.inspector.shared'
import { InspectViewSubject } from './tab.state'

/**
 * The inspector floats over the diagram, for what the user picked. Its pin keeps it; it goes when the user
 * lets it go (its toggle, Escape, a click on the empty canvas or on what it shows) or moves on
 * (another tab, a walkthrough, the relationships)
 */
export const peek = machine.createStateConfig({
  entry: machine.assign({ inspector: ({ context }) => ({ ...context.inspector, shownAs: 'peek' as const }) }),
  on: {
    'inspector.pin': 'pinned',
    'inspector.toggle': 'closed',
    'inspector.dismiss': 'closed',
    // nothing is selected anymore: the view, and the inspector goes
    'diagram.paneClick': {
      target: 'closed',
      actions: inspect(InspectViewSubject),
    },
    // a click on what it shows lets it go; on anything else, it shows that (the region does it)
    'diagram.nodePicked': {
      guard: 'inspector shows what is picked',
      target: 'closed',
    },
    'diagram.edgeClick': {
      guard: and(['edges are clickable', 'inspector shows what is picked']),
      target: 'closed',
    },
    'diagram.openElementDetails': {
      guard: 'inspector shows what is picked',
      target: 'closed',
    },
    'diagram.walkthroughStarted': 'closed',
    'diagram.openRelationshipsBrowser': 'closed',
    'diagram.openRelationshipDetails': 'closed',
  },
})
