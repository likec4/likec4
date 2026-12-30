import type { DockState } from './dock'
import type { TabSnapshot } from './tab.machine'
import { deepEqual } from 'fast-equals'
import { stringify, tryParse } from 'jsurl2'
import { keys, omit, pickBy } from 'remeda'
import { z } from 'zod'
import { selectInspectorPinned, selectIsComparing, selectSavedTab } from './tab.selectors'
import {
  type ReplayedEvent,
  centerOfViewport,
  InspectViewSubject,
  SAVED_TAB_VERSION,
  SavedTabSchema,
} from './tab.state'

/*
 * What a shared link has: the tab as the shell saves it (`SavedTabSchema`), and the version of that schema.
 * What the shell saves of a tab is in the link with no more code. The "Share" button asks the shell for its tab
 * (`selectTabToShare`) and puts it in the link (`encodeSharedTab`), and the share route saves it back
 * (`decodeSharedTab`, `saveSharedTab`).
 */

/** The path of the link has the project and the view, the other three are of the tab of who opens it */
const notShared = { id: true, projectId: true, viewId: true, title: true, viewType: true } as const

const TabToShareSchema = SavedTabSchema.required({ link: true })

/**
 * A saved tab with what a link has besides the tab itself
 */
export type TabToShare = z.infer<typeof TabToShareSchema>

const SharedTabSchema = TabToShareSchema.omit(notShared)

/**
 * A saved tab in a shared link: without its id, and without what is of its view
 */
export type SharedTab = z.infer<typeof SharedTabSchema>

/**
 * What a link leaves out, to be short: the parts that are as here
 */
const usual: SharedTab = {
  leftOpen: false,
  inspector: InspectViewSubject,
  relationships: null,
  relationshipDetails: null,
  expandedElement: null,
  link: {
    section: 'views',
    inspector: 'closed',
  },
  diagram: {
    viewport: { x: 0, y: 0, zoom: 1 },
    viewportChangedManually: false,
    dynamicViewVariant: 'sequence',
    walkthroughStepId: null,
    focusedNode: null,
    collapsedFlows: [],
  },
}

const round = (value: number, digits: number) => Number(value.toFixed(digits))

/**
 * The tab as the shell saves it, with what is not of the tab (the docks), and with what a reload does not bring back
 * (the selection, the comparison of the layouts). Not from here: ask the shell (`selectTabToShare`)
 */
export function captureTabToShare(tab: TabSnapshot, dock: DockState): TabToShare {
  const saved = selectSavedTab(tab)
  const { diagram } = tab.context
  const { xynodes, xyedges, view } = diagram.getSnapshot().context
  const center = saved.diagram.viewportChangedManually ? centerOfViewport(diagram, saved.diagram.viewport) : null
  const isComparing = selectIsComparing(tab)

  const replay: ReplayedEvent[] = []
  if (isComparing) {
    replay.push({ type: 'compare.start' })
  }
  const nodes = xynodes.filter(n => n.selected).map(n => n.data.id)
  const edges = xyedges.filter(e => e.selected).map(e => e.data.id)
  if (nodes.length + edges.length > 0) {
    replay.push({ type: 'xyflow.select', nodes, edges })
  }

  const inspector = () => {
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
    ...saved,
    link: {
      section: dock.left.section,
      inspector: inspector(),
      comparing: isComparing ? view._layout ?? 'manual' : undefined,
    },
    diagram: {
      ...saved.diagram,
      // for a canvas of any size: `center` takes its place
      viewport: usual.diagram.viewport,
      center: center
        ? { x: round(center.x, 0), y: round(center.y, 0), zoom: round(center.zoom, 3) }
        : undefined,
      replay: replay.length > 0 ? replay : undefined,
    },
  }
}

type Parts = Readonly<Record<string, unknown>>

/** The parts of a value that are not as usual */
const unusual = (value: Parts, usual: Parts): Parts =>
  pickBy(value, (part, key) => part !== undefined && !deepEqual(part, usual[key]))

/**
 * The tab as text for the URL: JSURL2, without the parts that are as {@link usual}. It is readable and short,
 * and what finds links in a text takes it whole: its brackets are balanced, so do not use the `short` option,
 * which leaves the last ones out.
 *
 * Put it in a URL as it is: `URLSearchParams`, and the router with it, would escape its brackets and tildes.
 */
export function encodeSharedTab({ diagram, link, ...tab }: SharedTab): string {
  const parts = {
    // a tab to share still has the ones that are not
    ...unusual(omit(tab as Partial<TabToShare>, keys(notShared)), usual),
    diagram: unusual(diagram, usual.diagram),
    link: unusual(link, usual.link),
  }
  return stringify({ v: SAVED_TAB_VERSION, ...pickBy(parts, part => !deepEqual(part, {})) })
}

const LinkSchema = z.looseObject({
  /** {@link SAVED_TAB_VERSION} of the LikeC4 that made the link */
  v: z.number(),
  diagram: z.looseObject({}).optional(),
  link: z.looseObject({}).optional(),
})

/**
 * Why a link cannot be read: it is `damaged` (cut), or it is of an `otherVersion` of the schema, which this one
 * does not understand
 */
export type SharedLinkProblem = 'damaged' | 'otherVersion'

/**
 * The tab of a link. One of another version is read too, if it fits the schema
 */
export function decodeSharedTab(text: string): { tab: SharedTab } | { problem: SharedLinkProblem } {
  // A cut text would be read up to the cut: some of the tab would be lost without a word.
  // Inside of a string the brackets are escaped
  const isWhole = text.split('(').length === text.split(')').length
  const link = LinkSchema.safeParse(isWhole ? tryParse<unknown>(text, null) : null)
  if (!link.success) {
    return { problem: 'damaged' }
  }
  const { v, ...parts } = link.data
  const tab = SharedTabSchema.safeParse({
    ...usual,
    ...parts,
    diagram: { ...usual.diagram, ...parts.diagram },
    link: { ...usual.link, ...parts.link },
  })
  if (!tab.success) {
    return { problem: v === SAVED_TAB_VERSION ? 'damaged' : 'otherVersion' }
  }
  return { tab: tab.data }
}
