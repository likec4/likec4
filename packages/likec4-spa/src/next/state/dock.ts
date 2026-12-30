import type { OutlineSteps, ViewPaddings } from '@likec4/diagram'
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

/** The inspector has no widest: it is as wide as the shell lets it be (see {@link selectRightMaxWidth}) */
export const RIGHT_WIDTH = { min: 280, default: 340 } as const

/** The room the diagram keeps beside the inspector, however wide the inspector is dragged */
const CENTER_MIN = 320

/** Padding of the shell around its docks, on each side */
const SHELL_PADDING = 8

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
     * What it shows during a walkthrough: all steps, or only the card of the current one. The same for all tabs
     */
    readonly walkthroughSteps: OutlineSteps
    /**
     * What it lists while the tab asks for nothing else (see {@link LeftDockSection}), the same for all tabs
     */
    readonly section: LeftDockSection
  }
  readonly right: {
    /**
     * The inspector of the active tab, as it is shown (see {@link InspectorMode}): each tab has its own,
     * this mirrors the active one for the layout
     */
    readonly mode: InspectorMode
    /**
     * Whether the user keeps the inspector pinned: a new tab starts with it, and so does the next visit
     */
    readonly pinned: boolean
    /**
     * The same for all tabs
     */
    readonly width: number
  }
  /**
   * Where the free center is, measured after the docks settle
   */
  readonly center: Insets
  /**
   * How wide the shell is: the inspector is no wider than it leaves room for (not kept between visits)
   */
  readonly shellWidth: number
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
}

/**
 * What the left dock lists of the project: its views, the tree of its elements, or its docs
 * (the views if it has none).
 * A walkthrough, a comparison of layouts and a model diff take the dock for their own (see `selectLeftDockMode`).
 */
export type LeftDockSection = 'views' | 'elements' | 'docs'

/**
 * How the inspector is shown. The tab owns it (the states of its `inspector` region), the layout follows:
 * - `pinned`: the user opened it. It stays until the user closes it, and the diagram fits beside it.
 * - `peek`: what the user picked opened it (an element, a relationship, a search result, the details of an element).
 *   It floats over the diagram, which does not move, and goes on Escape, a click on the empty canvas,
 *   another tab, a walkthrough or the relationships. Its pin keeps it (`pinned`).
 * - `expanded`: on an element, in place of the diagram (see `ExpandedElement`).
 * - `closed`
 */
export type InspectorMode = 'closed' | 'peek' | 'pinned' | 'expanded'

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
   * The inspector as the tab shows it now (see `selectInspectorMode`)
   */
  readonly inspector: InspectorMode
  /**
   * Whether the user keeps it pinned in the tab; `null` while that cannot be told (it is expanded)
   */
  readonly inspectorPinned: boolean | null
}

export type DockEvent =
  | { type: 'dock.setResizing'; resizing: boolean }
  /**
   * Resizes what the left dock shows: the steps of a walkthrough have their own width
   */
  | { type: 'dock.resizeLeft'; width: number }
  /**
   * The left dock lists the views, the elements, or the docs
   */
  | { type: 'dock.showLeftSection'; section: LeftDockSection }
  /**
   * The steps of a walkthrough: all of them, or only the current one
   */
  | { type: 'dock.showSteps'; steps: OutlineSteps }
  | { type: 'dock.resizeRight'; width: number }
  /**
   * The free center was measured, and the shell around it (the window was resized, a dock moved)
   */
  | { type: 'dock.centerMeasured'; insets: Insets; shellWidth: number }
  | { type: 'dock.openSearch'; request?: string | undefined }
  | { type: 'dock.closeSearch' }
  /**
   * The active tab changed what the layout follows of it, or another tab became active
   */
  | { type: 'dock.followTab'; layout: TabLayout }

export const initialDock: DockState = {
  left: {
    open: false,
    width: LEFT_WIDTH.default,
    walkthroughWidth: WALKTHROUGH_WIDTH.default,
    walkthroughSteps: 'all',
    section: 'views',
  },
  right: { mode: 'pinned', pinned: true, width: RIGHT_WIDTH.default },
  center: {
    top: 60,
    right: RIGHT_WIDTH.default + DOCK_GAP,
    bottom: DOCK_GAP,
    left: DOCK_GAP,
  },
  // until the shell is measured: as the window
  shellWidth: typeof window === 'undefined' ? Number.POSITIVE_INFINITY : window.innerWidth,
  walkthrough: false,
  resizing: false,
  search: false,
  searchRequest: '',
}

const clamp = (value: number, { min, max }: { min: number; max: number }): number =>
  Math.min(max, Math.max(min, Math.round(value)))

/**
 * The dock after `event`: the same object if nothing changed
 */
export function reduceDock(dock: DockState, event: DockEvent): DockState {
  switch (event.type) {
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
    case 'dock.showSteps':
      return event.steps === dock.left.walkthroughSteps
        ? dock
        : { ...dock, left: { ...dock.left, walkthroughSteps: event.steps } }
    case 'dock.resizeRight':
      return {
        ...dock,
        right: { ...dock.right, width: clamp(event.width, { min: RIGHT_WIDTH.min, max: selectRightMaxWidth(dock) }) },
      }
    case 'dock.centerMeasured': {
      const sameCenter = shallowEqual(dock.center, event.insets)
      return sameCenter && event.shellWidth === dock.shellWidth
        ? dock
        : { ...dock, center: sameCenter ? dock.center : event.insets, shellWidth: event.shellWidth }
    }
    case 'dock.openSearch':
      return dock.search ? dock : { ...dock, search: true, searchRequest: event.request ?? '' }
    case 'dock.closeSearch':
      return dock.search ? { ...dock, search: false } : dock
    case 'dock.followTab': {
      const { walkthrough, leftOpen, inspector, inspectorPinned } = event.layout
      let next = dock
      if (walkthrough !== next.walkthrough) {
        next = { ...next, walkthrough }
      }
      if (leftOpen !== next.left.open) {
        next = { ...next, left: { ...next.left, open: leftOpen } }
      }
      const pinned = inspectorPinned ?? next.right.pinned
      if (inspector !== next.right.mode || pinned !== next.right.pinned) {
        next = { ...next, right: { ...next.right, mode: inspector, pinned } }
      }
      return next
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
 * The widest the inspector can be: the shell but the left dock, if open, and the room the diagram keeps.
 * Never under its minimum, in a shell too narrow for all three
 */
export function selectRightMaxWidth(dock: DockState): number {
  const left = dock.left.open ? selectLeftWidth(dock) + DOCK_GAP : 0
  return Math.max(RIGHT_WIDTH.min, dock.shellWidth - 2 * SHELL_PADDING - left - CENTER_MIN - DOCK_GAP)
}

/**
 * Width of the inspector: as the user left it, as far as the shell has room for it now
 * (a window made narrower, the left dock opened)
 */
export function selectRightWidth(dock: DockState): number {
  return Math.min(dock.right.width, selectRightMaxWidth(dock))
}

/**
 * Grid columns: a closed dock is a zero-width column, and so is the inspector that floats (`peek`)
 */
export function selectGridColumns(dock: DockState): string {
  const left = dock.left.open ? selectLeftWidth(dock) + DOCK_GAP : 0
  const right = dock.right.mode === 'pinned' ? selectRightWidth(dock) + DOCK_GAP : 0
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
      walkthroughSteps: z.enum(['all', 'current']).default(defaultLeft.walkthroughSteps),
      section: z.enum(['views', 'elements', 'docs']).default(defaultLeft.section),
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
function storedRightMode(right: StoredRight): 'pinned' | 'closed' | undefined {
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
 * What {@link DockStorage} keeps of the dock: the widths, the left dock and what it lists, whether the user keeps
 * the inspector pinned, where the center was
 */
export function selectStoredDock(dock: DockState) {
  return {
    center: dock.center,
    left: dock.left,
    right: {
      mode: dock.right.pinned ? 'pinned' as const : 'closed' as const,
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
      // until a tab is shown: as the user kept it
      const pinned = (storedRightMode(right) ?? 'pinned') === 'pinned'
      return {
        ...initialDock,
        center,
        left,
        right: { mode: pinned ? 'pinned' : 'closed', pinned, width: right.width },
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
