import type { ViewPadding } from '../LikeC4Diagram.props'

export const ZIndexes = {
  Compound: 1,
  // XYFlow increments zIndexes of compounds
  Edge: 20,
  EdgeLabel: 25,
  Element: 20,
  Max: 30,
} as const

export const MinZoom = 0.1
export const MaxZoom = 3
/**
 * Number of nodes and edges, from which the diagram is moved as one GPU layer during pan and zoom.
 * Smaller diagrams are fast enough without it.
 */
export const LargeGraphSize = 250

/**
 * Space at the top of the viewport taken by panels
 */
export const TopPanelsHeight = 58

/**
 * Bottom of the top panels: headers of compounds stick right below them
 */
export const TopPanelsBottom = 52

export const FitViewPaddings = {
  default: '16px',
  withControls: {
    top: `${TopPanelsHeight}px`,
    left: '16px',
    right: '16px',
    bottom: '16px',
  },
} satisfies Record<string, ViewPadding>

export const MAX_COMPOUND_DEPTH = 5

export const IS_SERVER = typeof window === 'undefined'
