import { styled } from '@likec4/styles/jsx'
import { createLink } from '@tanstack/react-router'

/**
 * Layout of the shell: a transparent grid over the diagram.
 * The top bar spans all columns; below it the left dock, the free center and the right dock.
 * A closed dock is a zero-width column, so the center grows and the other panels stay put.
 */
export const ShellGrid = styled('div', {
  base: {
    position: 'absolute',
    inset: '0',
    zIndex: 'panel',
    display: 'grid',
    gridTemplateAreas: '"top top top" "left center right"',
    gridTemplateRows: '[auto minmax(0, 1fr)]',
    rowGap: '2',
    padding: '2',
    pointerEvents: 'none',
    transitionProperty: 'grid-template-columns',
    transitionDuration: '[300ms]',
    transitionTimingFunction: '[cubic-bezier(0.2, 0, 0, 1)]',
    _motionReduce: {
      transitionDuration: '[0ms]',
    },
  },
})

/** Top bar: groups of controls, each on its own panel */
export const TopBar = styled('div', {
  base: {
    gridArea: 'top',
    display: 'flex',
    alignItems: 'stretch',
    gap: '2',
    minWidth: '0',
  },
})

/** Panel of the top bar */
export const BarPanel = styled('div', {
  base: {
    layerStyle: 'surface.panel',
    display: 'flex',
    alignItems: 'center',
    gap: '1',
    minWidth: '0',
    height: '[44px]',
    paddingInline: '1.5',
    pointerEvents: 'auto',
  },
})

/**
 * Side dock. It keeps its width while its column collapses,
 * so it slides out over the window edge and fades.
 */
export const SideDock = styled('aside', {
  base: {
    layerStyle: 'surface.panel',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    minHeight: '0',
    pointerEvents: 'auto',
    transitionProperty: 'opacity',
    transitionDuration: '[200ms]',
    transitionTimingFunction: '[cubic-bezier(0.2, 0, 0, 1)]',
    '&[data-open=false]': {
      opacity: '[0]',
      pointerEvents: 'none',
    },
  },
  variants: {
    side: {
      // The gap to the center is a margin, so a collapsed column takes the whole panel off screen
      left: { gridArea: 'left', justifySelf: 'end', marginRight: '2' },
      right: { gridArea: 'right', justifySelf: 'start', marginLeft: '2' },
    },
  },
})

/** The free area between the docks: floating tools go here */
export const Center = styled('div', {
  base: {
    gridArea: 'center',
    position: 'relative',
    minWidth: '0',
    minHeight: '0',
  },
})

/** Square icon button in the top bar */
export const IconButton = styled('button', {
  base: {
    layerStyle: 'button.default',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    width: '[28px]',
    height: '[28px]',
    borderRadius: 'sm',
  },
})

/** Scrollable body of a dock */
export const DockBody = styled('div', {
  base: {
    flex: '1',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
})

export const Section = styled('section', {
  base: {
    marginBottom: '4',
  },
})

export const SectionTitle = styled('h2', {
  base: {
    textStyle: 'caption',
    color: 'text.dimmed',
    marginBottom: '1',
  },
})

/** Row of a list: a link to a view */
const ListRowAnchor = styled('a', {
  base: {
    layerStyle: 'listItem',
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    minHeight: '[30px]',
    paddingInline: '2',
    borderRadius: 'sm',
    textStyle: 'control',
    textDecoration: 'none',
    '& > span:first-child': { truncate: true, flex: '1' },
  },
})

export const RowLink = createLink(ListRowAnchor)

/** Secondary text on the right of a row */
export const RowMeta = styled('span', {
  base: {
    textStyle: 'caption',
    color: 'text.subtle',
    flex: 'none',
  },
})
