import type { ViewPaddings } from '@likec4/diagram'
import type { SearchFilter, SearchScope } from '../search/model-search'
import { shallowEqual } from 'fast-equals'
import { z } from 'zod'

/** Gap between panels, same as the grid gap (`2` = 8px) */
export const DOCK_GAP = 8

/** Room left around the diagram inside the free center */
const FIT_MARGIN = 16

/** Widths of the docks, in px (the user resizes them within) */
export const LEFT_WIDTH = { min: 220, default: 300, max: 480 } as const

/** The left dock while it shows the steps of a walkthrough: has its own width (notes need the room) */
export const WALKTHROUGH_WIDTH = { min: 280, default: 400, max: 640 } as const

export const RIGHT_WIDTH = { min: 280, default: 340, max: 560 } as const

/**
 * Distances from the shell edges to the free center, in px
 */
export interface Insets {
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly left: number
}

/**
 * The layout of the shell around the diagram: the docks, the free center, the search.
 * Part of the shell (see `ShellContext.dock`), changed by the `dock.*` events with {@link reduceDock}.
 */
export interface DockState {
  readonly left: {
    /**
     * The left dock of the active tab: each tab has its own (see `leftColumnMachine`),
     * this mirrors the active one for the layout, and is kept for the first tab of the next visit
     */
    readonly open: boolean
    /**
     * The same for all tabs
     */
    readonly width: number
    /**
     * Its width during a walkthrough, the same for all tabs too
     */
    readonly walkthroughWidth: number
    /**
     * What it lists while the tab asks for nothing else (see {@link LeftDockSection}), the same for all tabs
     */
    readonly section: LeftDockSection
  }
  readonly right: {
    /**
     * The inspector, the same for all tabs (see {@link RightDockMode})
     */
    readonly mode: RightDockMode
    readonly width: number
    /**
     * The active tab hid the inspector (a walkthrough, the relationships over the diagram):
     * how it was, to put it back
     */
    readonly hiddenFrom?: RightDockMode | undefined
  }
  /**
   * Where the free center is, measured after the docks settle
   */
  readonly center: Insets
  /**
   * A walkthrough runs in the active tab: the left dock has its other width meanwhile (not kept between visits)
   */
  readonly walkthrough: boolean
  /**
   * The user drags the edge of a dock: the columns follow at once, without their transition
   */
  readonly resizing: boolean
  /**
   * The search is open over the shell (not kept between visits)
   */
  readonly search: boolean
  /**
   * What the search opens with: what the diagram asked for (a tag), empty from the top bar
   */
  readonly searchRequest: string
  /**
   * The search as it was left (not cancelled): it opens with it again, in the same project
   */
  readonly lastSearch: LastSearch | null
}

/**
 * What the left dock lists of the project: its views, or the tree of its elements.
 * A walkthrough, a comparison of layouts and a model diff take the dock for their own (see `selectLeftDockMode`).
 */
export type LeftDockSection = 'views' | 'elements'

/**
 * How the inspector is shown:
 * - `pinned`: the user opened it. It stays until the user closes it, and the diagram fits beside it.
 * - `peek`: what the user picked opened it (an element, a relationship, a search result, the details of an element).
 *   It floats over the diagram, which does not move, and goes on Escape, a click on the empty canvas,
 *   another view or tab. Its pin keeps it (`pinned`).
 * - `closed`
 */
export type RightDockMode = 'closed' | 'peek' | 'pinned'

/**
 * The search as it was left: its text, filters and scope, in a project
 */
export interface LastSearch {
  readonly projectId: string
  readonly text: string
  readonly filters: ReadonlyArray<SearchFilter>
  readonly scope: SearchScope
}

/**
 * What the layout follows of the active tab
 */
export interface TabLayout {
  /**
   * A walkthrough runs: the left dock has its other width
   */
  readonly walkthrough: boolean
  readonly leftOpen: boolean
  /**
   * The tab hides the inspector (see `selectInspectorHidden`)
   */
  readonly inspectorHidden: boolean
}

export type DockEvent =
  /**
   * The inspector toggle (the top bar, the close button of the dock): opens it pinned, or closes it
   */
  | { type: 'dock.toggleRight' }
  /**
   * Keeps the inspector that floats: it pins it
   */
  | { type: 'dock.pinRight' }
  /**
   * The user picked something to inspect: a closed inspector opens over the diagram (`peek`)
   */
  | { type: 'dock.peekRight' }
  /**
   * Escape, a click on the empty canvas, another view or tab: the inspector that floats goes
   */
  | { type: 'dock.dismissRight' }
  | { type: 'dock.setResizing'; resizing: boolean }
  /**
   * Resizes what the left dock shows: the steps of a walkthrough have their own width
   */
  | { type: 'dock.resizeLeft'; width: number }
  /**
   * The left dock lists the views, or the elements
   */
  | { type: 'dock.showLeftSection'; section: LeftDockSection }
  | { type: 'dock.resizeRight'; width: number }
  | { type: 'dock.centerMeasured'; insets: Insets }
  | { type: 'dock.openSearch'; request?: string | undefined }
  /**
   * The search closes, as it was left (to open with it again), or cancelled (`last` is null: it is forgotten)
   */
  | { type: 'dock.closeSearch'; last?: LastSearch | null | undefined }
  /**
   * The active tab changed what the layout follows of it, or another tab became active
   */
  | { type: 'dock.followTab'; layout: TabLayout }

export const initialDock: DockState = {
  left: { open: false, width: LEFT_WIDTH.default, walkthroughWidth: WALKTHROUGH_WIDTH.default, section: 'views' },
  right: { mode: 'pinned', width: RIGHT_WIDTH.default },
  center: {
    top: 60,
    right: RIGHT_WIDTH.default + DOCK_GAP,
    bottom: DOCK_GAP,
    left: DOCK_GAP,
  },
  walkthrough: false,
  resizing: false,
  search: false,
  searchRequest: '',
  lastSearch: null,
}

const clamp = (value: number, { min, max }: { min: number; max: number }): number =>
  Math.min(max, Math.max(min, Math.round(value)))

const setRightMode = (dock: DockState, mode: RightDockMode): DockState =>
  mode === dock.right.mode ? dock : { ...dock, right: { ...dock.right, mode } }

/**
 * The inspector that floats goes, also one the tab hid: it does not come back
 */
function dismissRight(dock: DockState): DockState {
  const { mode, hiddenFrom } = dock.right
  if (mode !== 'peek' && hiddenFrom !== 'peek') {
    return dock
  }
  return {
    ...dock,
    right: {
      ...dock.right,
      mode: mode === 'peek' ? 'closed' : mode,
      ...hiddenFrom === 'peek' && { hiddenFrom: 'closed' },
    },
  }
}

/**
 * Hides the inspector, keeping how it was; or puts it back as it was
 */
function suspendRight(dock: DockState, hide: boolean): DockState {
  if (hide) {
    if (dock.right.hiddenFrom !== undefined) {
      return dock
    }
    return { ...dock, right: { ...dock.right, mode: 'closed', hiddenFrom: dock.right.mode } }
  }
  const hiddenFrom = dock.right.hiddenFrom
  if (hiddenFrom === undefined) {
    return dock
  }
  return { ...dock, right: { mode: hiddenFrom, width: dock.right.width } }
}

/**
 * The dock after `event`: the same object if nothing changed
 */
export function reduceDock(dock: DockState, event: DockEvent): DockState {
  switch (event.type) {
    case 'dock.toggleRight':
      return setRightMode(dock, dock.right.mode === 'closed' ? 'pinned' : 'closed')
    case 'dock.pinRight':
      return dock.right.mode === 'peek' ? setRightMode(dock, 'pinned') : dock
    case 'dock.peekRight':
      return dock.right.mode === 'closed' ? setRightMode(dock, 'peek') : dock
    case 'dock.dismissRight':
      return dismissRight(dock)
    case 'dock.setResizing':
      return event.resizing === dock.resizing ? dock : { ...dock, resizing: event.resizing }
    case 'dock.resizeLeft':
      return {
        ...dock,
        left: {
          ...dock.left,
          ...dock.walkthrough
            ? { walkthroughWidth: clamp(event.width, WALKTHROUGH_WIDTH) }
            : { width: clamp(event.width, LEFT_WIDTH) },
        },
      }
    case 'dock.showLeftSection':
      return event.section === dock.left.section ? dock : { ...dock, left: { ...dock.left, section: event.section } }
    case 'dock.resizeRight':
      return { ...dock, right: { ...dock.right, width: clamp(event.width, RIGHT_WIDTH) } }
    case 'dock.centerMeasured':
      return shallowEqual(dock.center, event.insets) ? dock : { ...dock, center: event.insets }
    case 'dock.openSearch':
      return dock.search ? dock : { ...dock, search: true, searchRequest: event.request ?? '' }
    case 'dock.closeSearch':
      return dock.search ? { ...dock, search: false, lastSearch: event.last ?? null } : dock
    case 'dock.followTab': {
      const { walkthrough, leftOpen, inspectorHidden } = event.layout
      let next = dock
      if (walkthrough !== next.walkthrough) {
        // a walkthrough is long, and moves on from what the inspector floated for
        next = { ...walkthrough ? dismissRight(next) : next, walkthrough }
      }
      if (leftOpen !== next.left.open) {
        next = { ...next, left: { ...next.left, open: leftOpen } }
      }
      // idempotent: puts back only what it hid
      return suspendRight(next, inspectorHidden)
    }
  }
}

/**
 * Width of the left dock: the steps of a walkthrough have their own
 */
export function selectLeftWidth(dock: DockState): number {
  return dock.walkthrough ? dock.left.walkthroughWidth : dock.left.width
}

/**
 * Grid columns: a closed dock is a zero-width column, and so is the inspector that floats (`peek`)
 */
export function selectGridColumns(dock: DockState): string {
  const left = dock.left.open ? selectLeftWidth(dock) + DOCK_GAP : 0
  const right = dock.right.mode === 'pinned' ? dock.right.width + DOCK_GAP : 0
  return `${left}px minmax(0, 1fr) ${right}px`
}

/**
 * Padding for the diagram to fit into the free center
 */
export function selectFitPadding(dock: DockState): ViewPaddings {
  const { top, right, bottom, left } = dock.center
  return {
    top: `${top + FIT_MARGIN}px`,
    right: `${right + FIT_MARGIN}px`,
    bottom: `${bottom + FIT_MARGIN}px`,
    left: `${left + FIT_MARGIN}px`,
  }
}

const STORAGE_KEY = 'likec4.next.dock-shell'

const { center: defaultCenter, left: defaultLeft, right: defaultRight } = initialDock

/**
 * What is kept between visits. A value stored before a part existed keeps its default.
 * The inspector stored before the modes has `open`.
 */
const StoredDockSchema = z.object({
  version: z.literal(1),
  context: z.object({
    center: z.object({
      top: z.number().default(defaultCenter.top),
      right: z.number().default(defaultCenter.right),
      bottom: z.number().default(defaultCenter.bottom),
      left: z.number().default(defaultCenter.left),
    }).default(defaultCenter),
    left: z.object({
      open: z.boolean().default(defaultLeft.open),
      width: z.number().default(defaultLeft.width),
      walkthroughWidth: z.number().default(defaultLeft.walkthroughWidth),
      section: z.enum(['views', 'elements']).default(defaultLeft.section),
    }).default(defaultLeft),
    right: z.object({
      mode: z.enum(['closed', 'peek', 'pinned']).optional(),
      open: z.boolean().optional(),
      width: z.number().default(defaultRight.width),
    }).default({ width: defaultRight.width }),
  }),
})

type StoredRight = z.infer<typeof StoredDockSchema>['context']['right']

/**
 * The stored inspector: a floating one is not kept (the next visit has it closed)
 */
function storedRightMode(right: StoredRight): RightDockMode | undefined {
  switch (true) {
    case right.mode !== undefined:
      return right.mode === 'pinned' ? 'pinned' : 'closed'
    case right.open !== undefined:
      return right.open ? 'pinned' : 'closed'
    default:
      return undefined
  }
}

/**
 * What {@link DockStorage} keeps of the dock: the widths, the left dock and what it lists, the pinned inspector
 * (as it was if the tab hid it), where the center was
 */
export function selectStoredDock(dock: DockState) {
  return {
    center: dock.center,
    left: dock.left,
    right: {
      mode: dock.right.hiddenFrom ?? dock.right.mode,
      width: dock.right.width,
    },
  }
}

/**
 * The docks in the local storage, for the next visit.
 * The same key and format as the dock store had, so a stored value survives.
 */
export const DockStorage = {
  read(): DockState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) {
        return initialDock
      }
      const parsed = StoredDockSchema.safeParse(JSON.parse(raw))
      if (!parsed.success) {
        return initialDock
      }
      const { center, left, right } = parsed.data.context
      return {
        ...initialDock,
        center,
        left,
        right: { mode: storedRightMode(right) ?? defaultRight.mode, width: right.width },
      }
    } catch {
      return initialDock
    }
  },
  write(dock: DockState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, context: selectStoredDock(dock) }))
    } catch {
      // storage is full or not available: the docks are not kept
    }
  },
}
