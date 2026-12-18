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

const LEFT_WIDTH = { min: 220, default: 300, max: 480 } as const
/** The left dock is at least this wide while it shows the steps of a walkthrough (notes need the room) */
const WALKTHROUGH_LEFT_WIDTH = 400
const RIGHT_WIDTH = { min: 280, default: 340, max: 560 } as const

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
     * The inspector is shown or hidden by the user; selection does not open or close it,
     * the details the diagram asks for open it (see {@link createDockStore} `showRight`)
     */
    readonly open: boolean
    readonly width: number
    /**
     * If the inspector was opened/closed explicitly by the diagram,
     * it will be restored to this state when the diagram is closed
     */
    readonly restoreTo?: boolean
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
  right: { open: true, width: RIGHT_WIDTH.default },
  center: {
    top: 60,
    right: RIGHT_WIDTH.default + DOCK_GAP,
    bottom: DOCK_GAP,
    left: DOCK_GAP,
  },
  walkthrough: false,
  search: false,
  searchRequest: '',
  lastSearch: null,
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
 * Grid columns: a closed dock is a zero-width column
 */
function selectGridColumns(state: DockShellState): string {
  const left = state.left.open ? selectLeftWidth(state) + DOCK_GAP : 0
  const right = state.right.open ? state.right.width + DOCK_GAP : 0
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
       * Toggles the right dock
       * if input is provided, it will be used to determine the new state
       * if input is not provided, the dock will be toggled
       */
      toggleRight: (context, { input }: { input?: 'show' | 'hide' | 'restore' }, enq) => {
        // Force open/close/restore
        if (input) {
          const nextState = input === 'restore'
            // restore
            ? {
              width: context.right.width,
              open: context.right.restoreTo ?? context.right.open,
            }
            : {
              width: context.right.width,
              open: input === 'show',
              restoreTo: context.right.restoreTo ?? context.right.open,
            }
          if (nextState.open !== context.right.open) {
            enq.emit.panelChanged({ panel: 'right', state: nextState.open ? 'open' : 'closed' })
          }
          return {
            ...context,
            right: nextState,
          }
        }
        // Toggle
        const next = {
          ...context.right,
          open: !context.right.open,
        }
        enq.emit.panelChanged({ panel: 'right', state: next.open ? 'open' : 'closed' })
        return ({
          ...context,
          right: next,
        })
      },
      /**
       * Opens the inspector, if closed: the diagram asked for the details of an element
       */
      showRight: (context, _, enq) => {
        if (context.right.open) {
          return context
        }
        enq.emit.panelChanged({ panel: 'right', state: 'open' })
        return {
          ...context,
          right: { width: context.right.width, open: true },
        }
      },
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
    pick: pick(['center', 'left', 'right']),
    // Keep new fields of a dock when the stored value predates them
    merge: (stored, current) => ({
      ...current,
      center: { ...current.center, ...stored.center },
      left: { ...current.left, ...stored.left },
      right: { ...current.right, ...stored.right },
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

    searchRequest: store.select(s => s.search ? s.searchRequest : ''),
    lastSearch: store.select(s => s.lastSearch),
  }

  return Object.assign(store, {
    selectors,
  })
}

export type DockShellStore = ReturnType<typeof createDockStore>
