import type { CompareViewMode } from '@likec4/core/compute-view'
import type { DeploymentFqn, DiffId, EdgeId, Fqn, NodeId, StepPath } from '@likec4/core/types'
import type { DockState } from './dock'
import type { TabSnapshot } from './tab.machine'
import { deepEqual } from 'fast-equals'
import { stringify, tryParse } from 'jsurl2'
import { pickBy } from 'remeda'
import { z } from 'zod'
import { selectInspectorPinned, selectIsComparing, selectSavedTab } from './tab.selectors'
import {
  centerOfViewport,
  expandedSubject,
  InspectorSubjectSchema,
  InspectViewSubject,
  RelationshipDetailsStateSchema,
  RelationshipsBrowserStateSchema,
} from './tab.state'

/*
 * What a shared link has: a tab as it is on the screen, but its project and view, which are in the path of the link.
 * The "Share" button puts it in the link (`captureSharedTab`, `encodeSharedTab`), and the share route opens the tab
 * from it (`decodeSharedTab`, `prepareSharedTab`), before the shell starts.
 */

const id = <T extends string>() => z.custom<T>(v => typeof v === 'string' && v.length > 0)

/**
 * The format of the link. A part with its usual value is left out, so the link stays short.
 * Links live long: a new part must be optional, and a changed one needs a new version
 */
const SharedTabSchema = z.object({
  v: z.literal(1),
  /**
   * The left dock is open
   */
  leftOpen: z.boolean().default(false),
  section: z.enum(['views', 'elements']).default('views'),
  /**
   * How the inspector is shown, and on what
   */
  inspectorAs: z.enum(['closed', 'peek', 'pinned']).default('closed'),
  inspector: InspectorSubjectSchema.default(InspectViewSubject),
  /**
   * What the inspector is expanded on, in place of the diagram
   */
  expanded: z.discriminatedUnion('type', [
    z.object({ type: z.literal('element'), fqn: id<Fqn>() }),
    z.object({ type: z.literal('instance'), fqn: id<DeploymentFqn>() }),
    z.object({ type: z.literal('deploymentNode'), fqn: id<DeploymentFqn>() }),
  ]).optional(),
  /**
   * How a dynamic view is drawn
   */
  dynamic: z.enum(['diagram', 'sequence']).default('sequence'),
  diff: z.object({ id: id<DiffId>(), mode: z.enum(['as-is', 'changes', 'to-be']) }).optional(),
  /**
   * The layout shown, while the diagram compares the two
   */
  comparing: z.enum(['manual', 'auto']).optional(),
  /**
   * Where the user moved the diagram
   */
  center: z.object({ x: z.number(), y: z.number(), zoom: z.number().positive() }).optional(),
  walkthroughStep: id<StepPath>().optional(),
  focused: id<NodeId>().optional(),
  selectedNodes: z.array(id<NodeId>()).default([]),
  selectedEdges: z.array(id<EdgeId>()).default([]),
  collapsedFlows: z.array(id<StepPath>()).default([]),
  relationships: RelationshipsBrowserStateSchema.optional(),
  relationshipDetails: RelationshipDetailsStateSchema.optional(),
})

export type SharedTab = z.infer<typeof SharedTabSchema>

/** What a link leaves out */
const defaults: SharedTab = SharedTabSchema.parse({ v: 1 })

const round = (value: number, digits: number) => Number(value.toFixed(digits))

/**
 * The tab as it is on the screen
 */
export function captureSharedTab({ tab, dock, diff }: {
  tab: TabSnapshot
  dock: DockState
  diff: { diffId: DiffId | null; mode: CompareViewMode }
}): SharedTab {
  const saved = selectSavedTab(tab)
  const { diagram } = tab.context
  const { xynodes, xyedges, view } = diagram.getSnapshot().context
  const { viewport, viewportChangedManually, walkthroughStepId, focusedNode, collapsedFlows, dynamicViewVariant } =
    saved.diagram
  const center = viewportChangedManually ? centerOfViewport(diagram, viewport) : null

  const inspectorAs = () => {
    switch (true) {
      case tab.matches({ inspector: { docked: 'peek' } }):
        return 'peek'
      // expanded, it goes back to how the user keeps it
      case selectInspectorPinned(tab) ?? dock.right.pinned:
        return 'pinned'
      default:
        return 'closed'
    }
  }

  return {
    v: 1,
    leftOpen: saved.leftOpen,
    section: dock.left.section,
    inspectorAs: inspectorAs(),
    inspector: saved.inspector,
    expanded: saved.expandedElement ? expandedSubject(saved.expandedElement) : undefined,
    dynamic: view._type === 'dynamic' ? dynamicViewVariant : defaults.dynamic,
    diff: diff.diffId ? { id: diff.diffId, mode: diff.mode } : undefined,
    comparing: selectIsComparing(tab) ? view._layout ?? 'manual' : undefined,
    center: center
      ? { x: round(center.x, 0), y: round(center.y, 0), zoom: round(center.zoom, 3) }
      : undefined,
    walkthroughStep: walkthroughStepId ?? undefined,
    focused: focusedNode ?? undefined,
    selectedNodes: xynodes.filter(n => n.selected).map(n => n.data.id),
    selectedEdges: xyedges.filter(e => e.selected).map(e => e.data.id),
    collapsedFlows,
    relationships: saved.relationships ?? undefined,
    relationshipDetails: saved.relationshipDetails ?? undefined,
  }
}

/**
 * The tab as text for the URL: JSURL2, without the parts that have their usual values. It is readable and short,
 * and what finds links in a text takes it whole: its brackets are balanced, so do not use the `short` option,
 * which leaves the last ones out.
 *
 * Put it in a URL as it is: `URLSearchParams`, and the router with it, would escape its brackets and tildes.
 */
export function encodeSharedTab(shared: SharedTab): string {
  return stringify(pickBy(shared, (value, key) => key === 'v' || !deepEqual(value, defaults[key])))
}

/**
 * The tab of a link, `null` if it cannot be read (cut, or of a later version)
 */
export function decodeSharedTab(text: string): SharedTab | null {
  // A cut text would be read up to the cut: some of the tab would be lost without a word.
  // Inside of a string the brackets are escaped
  if (text.split('(').length !== text.split(')').length) {
    return null
  }
  const parsed = SharedTabSchema.safeParse(tryParse<unknown>(text, null))
  return parsed.success ? parsed.data : null
}
