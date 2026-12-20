import type { ViewPaddings } from '@likec4/diagram'
import type { SearchFilter, SearchScope } from './search/model-search'
import {
  type StandardSchemaV1,
  createStore,
} from '@xstate/store-react'
import { persist } from '@xstate/store/persist'
import { shallowEqual } from 'fast-equals'
import { pick } from 'remeda'

/** Gap between panels, same as the grid gap (`2` = 8px) */
export const DOCK_GAP = 8

/** Room left around the diagram inside the free center */
const FIT_MARGIN = 16

/** Widths of the docks, in px (the user resizes them within) */
export const LEFT_WIDTH = { min: 220, default: 300, max: 480 } as const
/** The left dock is at least this wide while it shows the steps of a walkthrough (notes need the room) */
const WALKTHROUGH_LEFT_WIDTH = 400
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

export interface DockShellState {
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
  }
  readonly right: {
    /**
     * The inspector, the same for all tabs (see {@link RightDockMode})
     */
    readonly mode: RightDockMode
    readonly width: number
    /**
     * A walkthrough hid the inspector: how it was, to put it back when the walkthrough ends
     */
    readonly hiddenFrom?: RightDockMode | undefined
  }
  /**
   * Where the free center is, measured after the docks settle
   */
  readonly center: Insets
  /**
   * A walkthrough runs in the active tab: the left dock is wider meanwhile (not kept between visits)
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

const initialState: DockShellState = {
  left: { open: false, width: LEFT_WIDTH.default },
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

/**
 * The stored inspector: one stored before the modes has `open`
 */
function storedRight(stored: Partial<DockShellState['right']> | undefined): Partial<DockShellState['right']> {
  if (!stored) {
    return {}
  }
  const legacy: unknown = Reflect.get(stored, 'open')
  const mode = stored.mode === 'pinned' || stored.mode === 'closed'
    ? stored.mode
    : typeof legacy === 'boolean'
    ? (legacy ? 'pinned' : 'closed')
    : undefined
  return {
    ...stored.width !== undefined && { width: stored.width },
    ...mode && { mode },
  }
}

const clamp = (value: number, { min, max }: { min: number; max: number }): number =>
  Math.min(max, Math.max(min, Math.round(value)))

/**
 * Width of the left dock: its own, at least {@link WALKTHROUGH_LEFT_WIDTH} during a walkthrough
 */
function selectLeftWidth(state: DockShellState): number {
  return state.walkthrough ? Math.max(state.left.width, WALKTHROUGH_LEFT_WIDTH) : state.left.width
}

/**
 * Grid columns: a closed dock is a zero-width column, and so is the inspector that floats (`peek`)
 */
function selectGridColumns(state: DockShellState): string {
  const left = state.left.open ? selectLeftWidth(state) + DOCK_GAP : 0
  const right = state.right.mode === 'pinned' ? state.right.width + DOCK_GAP : 0
  return `${left}px minmax(0, 1fr) ${right}px`
}

/**
 * Padding for the diagram to fit into the free center
 */
function selectFitPadding(state: DockShellState): ViewPaddings {
  const { top, right, bottom, left } = state.center
  return {
    top: `${top + FIT_MARGIN}px`,
    right: `${right + FIT_MARGIN}px`,
    bottom: `${bottom + FIT_MARGIN}px`,
    left: `${left + FIT_MARGIN}px`,
  }
}

function types<A>(): StandardSchemaV1<A, A> {
  return {} as StandardSchemaV1<A, A>
}

/**
 * The inspector in `mode`: tells when it opens or closes
 */
function setRightMode(
  context: DockShellState,
  mode: RightDockMode,
  enq: { emit: { panelChanged: (event: { panel: 'left' | 'right'; state: 'open' | 'closed' }) => void } },
): DockShellState {
  if (mode === context.right.mode) {
    return context
  }
  if ((mode === 'closed') !== (context.right.mode === 'closed')) {
    enq.emit.panelChanged({ panel: 'right', state: mode === 'closed' ? 'closed' : 'open' })
  }
  return { ...context, right: { ...context.right, mode } }
}

export function createDockStore() {
  const store = createStore({
    schemas: {
      context: types<DockShellState>(),
      emitted: {
        panelChanged: types<{ panel: 'left' | 'right'; state: 'open' | 'closed' }>(),
        centerUpdated: types<{}>(),
      },
    },
    context: initialState,
    on: {
      /**
       * The inspector toggle (the top bar, the close button of the dock): opens it pinned, or closes it
       */
      toggleRight: (context, _: {}, enq) =>
        setRightMode(context, context.right.mode === 'closed' ? 'pinned' : 'closed', enq),
      /**
       * Keeps the inspector that floats: it pins it
       */
      pinRight: (context, _: {}, enq) => context.right.mode === 'peek' ? setRightMode(context, 'pinned', enq) : context,
      /**
       * The user picked something to inspect: a closed inspector opens over the diagram (`peek`)
       */
      peekRight: (context, _: {}, enq) =>
        context.right.mode === 'closed' ? setRightMode(context, 'peek', enq) : context,
      /**
       * Escape, a click on the empty canvas, another view or tab: the inspector that floats goes
       */
      dismissRight: (context, _: {}, enq) =>
        context.right.mode === 'peek' ? setRightMode(context, 'closed', enq) : context,
      /**
       * A walkthrough hides the inspector while it runs, and puts it back as it was (a floating one stays closed)
       */
      suspendRight: (context, { state }: { state: 'hide' | 'restore' }, enq) => {
        if (state === 'hide') {
          const hiddenFrom = context.right.hiddenFrom ?? context.right.mode
          const next = setRightMode(context, 'closed', enq)
          return { ...next, right: { ...next.right, hiddenFrom } }
        }
        const hiddenFrom = context.right.hiddenFrom
        if (hiddenFrom === undefined) {
          return context
        }
        const next = setRightMode(context, hiddenFrom === 'pinned' ? 'pinned' : 'closed', enq)
        return { ...next, right: { mode: next.right.mode, width: next.right.width } }
      },
      setResizing: (context, { resizing }: { resizing: boolean }) =>
        resizing === context.resizing ? context : { ...context, resizing },
      resizeLeft: (context, { width }: { width: number }) => ({
        ...context,
        left: { ...context.left, width: clamp(width, LEFT_WIDTH) },
      }),
      resizeRight: (context, { width }: { width: number }) => ({
        ...context,
        right: { ...context.right, width: clamp(width, RIGHT_WIDTH) },
      }),

      centerMeasured: (context, { insets }: { insets: Insets }, enq) => {
        if (shallowEqual(context.center, insets)) {
          return context
        }
        enq.emit.centerUpdated()
        return { ...context, center: insets }
      },

      /**
       * A walkthrough started or ended in the active tab, or another tab became active
       */
      setWalkthrough: (context, { walkthrough }: { walkthrough: boolean }) =>
        walkthrough === context.walkthrough ? context : { ...context, walkthrough },

      openSearch: (context, { request = '' }: { request?: string }) =>
        context.search ? context : { ...context, search: true, searchRequest: request },
      /**
       * The search closes, as it was left (to open with it again), or cancelled (`last` is null: it is forgotten)
       */
      closeSearch: (context, { last = null }: { last?: LastSearch | null }) =>
        context.search ? { ...context, search: false, lastSearch: last } : context,

      /**
       * The left dock of the active tab opened or closed, or another tab became active
       */
      setLeftOpen: (context, { open }: { open: boolean }, enq) => {
        if (open === context.left.open) {
          return context
        }
        enq.emit.panelChanged({ panel: 'left', state: open ? 'open' : 'closed' })
        return {
          ...context,
          left: { ...context.left, open },
        }
      },
    },
  }).with(persist({
    name: 'likec4.next.dock-shell',
    version: 1,
    // the inspector that floats is not kept: the next visit has it closed
    pick: state => ({
      ...pick(state, ['center', 'left']),
      right: {
        mode: state.right.hiddenFrom ?? (state.right.mode === 'pinned' ? 'pinned' : 'closed'),
        width: state.right.width,
      },
    }),
    // Keep new fields of a dock when the stored value predates them
    merge: (stored, current) => ({
      ...current,
      center: { ...current.center, ...stored.center },
      left: { ...current.left, ...stored.left },
      right: { ...current.right, ...storedRight(stored.right) },
    }),
  }))

  const selectors = {
    gridColumns: store.select(
      selectGridColumns,
      shallowEqual,
    ),

    fitPadding: store.select(
      selectFitPadding,
      shallowEqual,
    ),

    left: store.select(c => c.left, shallowEqual),
    leftWidth: store.select(selectLeftWidth),
    right: store.select(c => c.right, shallowEqual),
    resizing: store.select(c => c.resizing),

    searchRequest: store.select(s => s.search ? s.searchRequest : ''),
    lastSearch: store.select(s => s.lastSearch, shallowEqual),

    openedState: store.select(
      c => ({
        leftOpened: c.left.open,
        rightOpened: c.right.mode !== 'closed',
      }),
      shallowEqual,
    ),
  }

  return Object.assign(store, {
    selectors,
  })
}

export type DockShellStore = ReturnType<typeof createDockStore>
