import type { ActorRefFrom, SnapshotFrom } from 'xstate'
import { machine } from './tab.machine.setup'
import { diagram } from './tab.machine.state.diagram'
import { doc } from './tab.machine.state.doc'
import { inspector } from './tab.machine.state.inspector'
import { leftDock } from './tab.machine.state.leftDock'
import { relationships } from './tab.machine.state.relationships'
import { expandedSubject, InspectViewSubject } from './tab.state'

/**
 * An open view, a child of the shell, with the diagram the shell created for it. Stopping it stops the diagram.
 *
 * Five regions:
 * - `diagram`: hears the diagram (`diagramLink`);
 * - `leftDock`: whether the left dock is open and what it shows, the views, the steps of a walkthrough,
 *   the drifts of a comparison of layouts, or the changes of the model diff selected. A walkthrough (a comparison)
 *   opens the dock and shows only its steps (the drifts).
 *   When it ends the dock shows the views and is put back as it was before.
 * - `inspector`: how the inspector is shown (closed, floating, pinned or expanded on an element: its states)
 *   and what it shows. A click on a node shows its element, a click on the canvas the view; links in the
 *   inspector go further, with a way back, as the details the diagram asks for do.
 *   Another view, or another project, shows the view.
 * - `relationships`: the relationships browser and the relationship details, over the diagram (the details over
 *   the browser: closing them shows it again). The diagram asks for them, the tab runs them (their actors are
 *   children of the tab) and does what they ask of the diagram. The inspector is hidden while either is open.
 *   Another view, or project, closes both.
 * - `doc`: the doc over the view, as the URL has it.
 */
export const tabMachine = machine.createMachine({
  context: ({ input }) => ({
    id: input.id,
    projectId: input.projectId,
    view: input.view,
    diff: input.diff ?? null,
    modelViewFeatures: null,
    diagram: input.diagram,
    leftDock: { open: input.leftOpen, restoreOpen: input.leftOpen },
    restore: input.restore ?? null,
    inspector: {
      // expanded on an element, the inspector is on it
      subject: input.expandedElement
        ? expandedSubject(input.expandedElement)
        : input.inspector ?? InspectViewSubject,
      back: [],
      startsAs: input.inspectorStartsAs,
      // a closed one comes floating first
      shownAs: input.inspectorStartsAs === 'pinned' ? 'pinned' : 'peek',
    },
    relationships: input.relationships ?? null,
    relationshipDetails: input.relationshipDetails ?? null,
    reveal: null,
    expandedElement: input.expandedElement ?? null,
    doc: input.doc ?? null,
  }),
  type: 'parallel',
  states: {
    diagram,
    relationships,
    inspector,
    leftDock,
    doc,
  },
})

type TabMachine = typeof tabMachine

export type TabActorRef = ActorRefFrom<TabMachine>

/**
 * The snapshot as the actor gives it: not `SnapshotFrom<TabMachine>`, which TypeScript does not take for the same
 * type (the actor ref carries the state schema in its general form)
 */
export type TabSnapshot = SnapshotFrom<TabActorRef>
