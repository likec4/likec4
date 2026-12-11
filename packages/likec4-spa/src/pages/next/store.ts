import type { Fqn } from '@likec4/core/types'
import {
  type StandardSchemaV1,
  type StoreFromStoreLogicCreator,
  createStoreLogic,
  useSelector,
} from '@xstate/store-react'
import { shallowEqual } from 'fast-equals'
import { createContext, use } from 'react'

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
    readonly width: number
  }
  /**
   * Element shown in the inspector; the right dock is open while it is set
   */
  readonly selected: Fqn | null
  /**
   * Where the free center is, measured after the docks settle
   */
  readonly center: Insets
}

const initialState: DockShellState = {
  left: { open: true, width: LEFT_WIDTH.default },
  right: { width: RIGHT_WIDTH.default },
  selected: null,
  center: { top: 60, right: DOCK_GAP, bottom: DOCK_GAP, left: LEFT_WIDTH.default + DOCK_GAP * 2 },
}

const clamp = (value: number, { min, max }: { min: number; max: number }): number =>
  Math.min(max, Math.max(min, Math.round(value)))

export const dockShellLogic = createStoreLogic({
  schemas: {
    context: {} as StandardSchemaV1<DockShellState, DockShellState>,
  },
  context: initialState,
  on: {
    toggleLeft: context => ({ ...context, left: { ...context.left, open: !context.left.open } }),
    resizeLeft: (context, { width }: { width: number }) => ({
      ...context,
      left: { ...context.left, width: clamp(width, LEFT_WIDTH) },
    }),
    resizeRight: (context, { width }: { width: number }) => ({
      ...context,
      right: { width: clamp(width, RIGHT_WIDTH) },
    }),
    select: (context, { fqn }: { fqn: Fqn | null }) => ({ ...context, selected: fqn }),
    closeInspector: context => ({ ...context, selected: null }),
    centerMeasured: (context, { insets }: { insets: Insets }) =>
      shallowEqual(context.center, insets) ? context : { ...context, center: insets },
  },
})

export type DockShellStore = StoreFromStoreLogicCreator<typeof dockShellLogic>

export const DockShellContext = createContext<DockShellStore | null>(null)

export function useDockShellStore(): DockShellStore {
  const store = use(DockShellContext)
  if (!store) {
    throw new Error('DockShellContext is missing')
  }
  return store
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

/**
 * Grid columns: a closed dock is a zero-width column
 */
export function selectGridColumns(state: DockShellState): string {
  const left = state.left.open ? state.left.width + DOCK_GAP : 0
  const right = state.selected !== null ? state.right.width + DOCK_GAP : 0
  return `${left}px minmax(0, 1fr) ${right}px`
}

/**
 * Padding for the diagram to fit into the free center
 */
export function selectFitPadding(state: DockShellState): Insets {
  const { top, right, bottom, left } = state.center
  return {
    top: top + FIT_MARGIN,
    right: right + FIT_MARGIN,
    bottom: bottom + FIT_MARGIN,
    left: left + FIT_MARGIN,
  }
}
