import { styled } from '@likec4/styles/jsx'
import { hiddenWhenCovered } from './hidden-when-covered'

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
    // A closed dock slides out past the edge: clip it here, without a scroll container
    // (with 'hidden' focus or scrollIntoView could scroll the whole shell sideways)
    overflow: 'clip',
    transitionProperty: 'grid-template-columns',
    // not an ease-out: most of its way is in the first frames, and a dock that closes seems to vanish
    transitionDuration: '[260ms]',
    transitionTimingFunction: '[cubic-bezier(0.4, 0, 0.2, 1)]',
    _motionReduce: {
      transitionDuration: '0',
    },
    // the columns follow the edge being dragged at once
    '&[data-resizing]': {
      transitionDuration: '0',
      cursor: 'ew-resize',
      userSelect: 'none',
    },
  },
})

/**
 * Side dock. It keeps its width while its column collapses,
 * so it slides out over the window edge. It fades only at the end, when it is almost out.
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
    transitionProperty: 'opacity, visibility',
    transitionDuration: '[200ms]',
    transitionTimingFunction: '[cubic-bezier(0.2, 0, 0, 1)]',
    '&[data-open=false]': {
      opacity: '0',
      pointerEvents: 'none',
      transitionDuration: '[80ms]',
      transitionDelay: '[180ms]',
    },
    _motionReduce: {
      transitionDelay: '0!',
    },
  },
  variants: {
    side: {
      // The gap to the center is a margin, so a collapsed column takes the whole panel off screen
      left: { gridArea: 'left', justifySelf: 'end', marginRight: '2', ...hiddenWhenCovered },
      right: {
        gridArea: 'right',
        justifySelf: 'start',
        marginLeft: '2',
        // floating over the diagram (its column is collapsed): at the edge, over the center
        '&[data-mode=peek]': {
          justifySelf: 'end',
          marginLeft: '0',
          // No column takes it out, it slides itself. Not `translate`: that one follows the fingers (`useSwipeAway`)
          _motionSafe: {
            transition: '[opacity 200ms, transform 260ms cubic-bezier(0.4, 0, 0.2, 1)]',
            '&[data-open=false]': {
              transform: '[translateX(calc(100% + 16px))]',
              transition: '[opacity 80ms 180ms, transform 260ms cubic-bezier(0.4, 0, 0.2, 1)]',
            },
          },
        },
        // the inspector expanded on an element: in place of the diagram, from the left dock to the edge
        '&[data-mode=expanded]': {
          gridColumn: '[2 / 4]',
          justifySelf: 'stretch',
          marginLeft: '0',
        },
      },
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
    transitionProperty: 'opacity, visibility',
    transitionDuration: '[150ms]',
    transitionDelay: '[100ms]',
    ...hiddenWhenCovered,
  },
})
