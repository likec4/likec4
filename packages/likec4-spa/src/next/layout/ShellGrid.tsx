import { styled } from '@likec4/styles/jsx'
import { hiddenUnderDoc, hiddenWhenCovered } from './hidden-when-covered'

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
 * Side dock. It keeps its width while its column collapses, and slides out over the window edge:
 * the left one with its column, the right one by itself (see its variant).
 * It fades only at the end, when it is almost out.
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
    // Beside a doc the docks lie flat on its page: no fill of their own (the parts that take the fill
    // of the panel, as the sticky head, follow it), no border. Not the inspector that floats over the text
    '&:is([data-doc] > *):not([data-mode=peek])': {
      '--colors-surface-default': '{colors.surface.canvas}',
      borderColor: 'transparent',
      boxShadow: 'none',
    },
  },
  variants: {
    /** Only as tall as what it shows (one step of a walkthrough): the diagram is seen under it */
    fitContent: {
      true: { alignSelf: 'start', maxHeight: '100%' },
    },
    side: {
      // The gap to the center is a margin, so a collapsed column takes the whole panel off screen
      left: { gridArea: 'left', justifySelf: 'end', marginRight: '2', ...hiddenWhenCovered },
      right: {
        gridArea: 'right',
        // At the edge of the window in both modes, so it stays in place when it is pinned or let go:
        // pinned, its column is as wide as the dock with its gap to the center; floating over the diagram,
        // the column is collapsed and the dock is over the center
        '&:not([data-mode=expanded])': {
          justifySelf: 'end',
          marginLeft: '2',
          // It slides itself, in step with its column. Not `translate`: that one follows the fingers (`useSwipeAway`)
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
    ...hiddenUnderDoc,
  },
})
