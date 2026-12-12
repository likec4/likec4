import type { Fqn } from '@likec4/core/types'
import type { ViewPadding } from '@likec4/diagram'
import {
  type StandardSchemaV1,
  createStore,
  useSelector,
} from '@xstate/store-react'
import { persist } from '@xstate/store/persist'
import { shallowEqual } from 'fast-equals'
import { createContext, use } from 'react'
import { pick } from 'remeda'

/** Gap between panels, same as the grid gap (`2` = 8px) */
export const DOCK_GAP = 8

/** Room left around the diagram inside the free center */
const FIT_MARGIN = 16

const LEFT_WIDTH = { min: 220, default: 300, max: 480 } as const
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
    readonly open: boolean
    readonly width: number
  }
  readonly right: {
    /**
     * The inspector is shown or hidden only by the user; selection does not open or close it
     */
    readonly open: boolean
    readonly width: number
  }
  /**
   * Element shown in the inspector; with none the inspector shows the current view
   */
  readonly selected: Fqn | null
  /**
   * Where the free center is, measured after the docks settle
   */
  readonly center: Insets
  /**
   * Set while a dynamic view walkthrough runs: the left dock shows its outline.
   * Remembers whether the dock was open before, to restore it when the walkthrough ends.
   */
  readonly walkthrough: {
    readonly leftWasOpen: boolean
  } | null
}

const initialState: DockShellState = {
  left: { open: false, width: LEFT_WIDTH.default },
  right: { open: true, width: RIGHT_WIDTH.default },
  selected: null,
  center: {
    top: 60,
    right: RIGHT_WIDTH.default + DOCK_GAP,
    bottom: DOCK_GAP,
    left: DOCK_GAP,
  },
  walkthrough: null,
}

const clamp = (value: number, { min, max }: { min: number; max: number }): number =>
  Math.min(max, Math.max(min, Math.round(value)))

/**
 * Grid columns: a closed dock is a zero-width column
 */
function selectGridColumns(state: DockShellState): string {
  const left = state.left.open ? state.left.width + DOCK_GAP : 0
  const right = state.right.open ? state.right.width + DOCK_GAP : 0
  return `${left}px minmax(0, 1fr) ${right}px`
}

/**
 * Padding for the diagram to fit into the free center
 */
function selectFitPadding(state: DockShellState): ViewPadding {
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
      toggleLeft: (context, _, enq) => {
        const next = {
          ...context.left,
          open: !context.left.open,
        }
        enq.emit.panelChanged({ panel: 'left', state: next.open ? 'open' : 'closed' })
        return ({
          ...context,
          left: next,
        })
      },
      toggleRight: (context, _, enq) => {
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
      resizeLeft: (context, { width }: { width: number }) => ({
        ...context,
        left: { ...context.left, width: clamp(width, LEFT_WIDTH) },
      }),
      resizeRight: (context, { width }: { width: number }) => ({
        ...context,
        right: { ...context.right, width: clamp(width, RIGHT_WIDTH) },
      }),

      select: (context, { fqn }: { fqn: Fqn | null }) =>
        context.selected === fqn ? context : { ...context, selected: fqn },

      centerMeasured: (context, { insets }: { insets: Insets }, enq) => {
        if (shallowEqual(context.center, insets)) {
          return context
        }
        enq.emit.centerUpdated()
        return { ...context, center: insets }
      },

      viewChanged: (context) => ({ ...context, selected: null }),

      /**
       * The walkthrough opens the left dock for its outline, and puts the dock back when it ends
       */
      walkthroughChanged: (context, { active }: { active: boolean }, enq) => {
        if (active === !!context.walkthrough) {
          return context
        }
        // starting: open the dock; ending: back to how it was
        const open = context.walkthrough ? context.walkthrough.leftWasOpen : true
        if (open !== context.left.open) {
          enq.emit.panelChanged({ panel: 'left', state: open ? 'open' : 'closed' })
        }
        return {
          ...context,
          left: { ...context.left, open },
          walkthrough: active ? { leftWasOpen: context.left.open } : null,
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

    left: store.select(c => ({
      ...c.left,
      walkthrough: !!c.walkthrough,
    }), shallowEqual),
    right: store.select(c => ({
      ...c.right,
      selected: c.selected,
    }), shallowEqual),
  }

  return Object.assign(store, {
    selectors,
  })
}

export type DockShellStore = ReturnType<typeof createDockStore>

export const DockShellContext = createContext<DockShellStore | null>(null)

export function useDockShellStore() {
  const store = use(DockShellContext)
  if (!store) {
    throw new Error('DockShellContext is missing')
  }
  return Object.assign(store, {
    use: {
      gridColumns: () => useSelector(store.selectors.gridColumns),
      fitPadding: () => useSelector(store.selectors.fitPadding),
      left: () => useSelector(store.selectors.left),
      right: () => useSelector(store.selectors.right),
    },
  })
}

/**
 * Selects from the shell state
 */
export function useDockShell<T>(selector: (state: DockShellState) => T): T {
  return useSelector(useDockShellStore(), s => selector(s.context), shallowEqual)
}

/**
 * Events of the shell state
 */
export function useDockShellActions(): DockShellStore['trigger'] {
  return useDockShellStore().trigger
}
