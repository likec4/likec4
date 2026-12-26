import type { OmittedHTMLProps } from '@likec4/styles/types'
import type { ComponentProps, PropsWithChildren } from 'react'
import { type UnstyledButtonProps, styled, UnstyledButton } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { token } from '@likec4/styles/tokens'
import { createLink } from '@tanstack/react-router'

/**
 * A part of the shell while a layer (the relationships) covers it: out of sight, of the tab order and of the
 * accessibility tree, but still in its place, so the diagram behind keeps the area it fits into.
 * The part transitions `opacity` and `visibility`
 */
export const hiddenWhenCovered = {
  '[data-covered] > &': {
    opacity: '0',
    visibility: 'hidden',
    transitionDelay: '0',
  },
} as const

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
    transitionDuration: '[300ms]',
    transitionTimingFunction: '[cubic-bezier(0.2, 0, 0, 1)]',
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
    transitionProperty: 'opacity, visibility',
    transitionDuration: '[200ms]',
    transitionTimingFunction: '[cubic-bezier(0.2, 0, 0, 1)]',
    '&[data-open=false]': {
      opacity: '0',
      pointerEvents: 'none',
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
        '&[data-mode=peek]': { justifySelf: 'end', marginLeft: '0' },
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

/** Square icon button in the top bar */
export const IconButton = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    width: 'control.xs',
    height: 'control.xs',
    borderRadius: 'sm',
    _active: {
      transform: 'translateY(1px)',
    },
  }),
})
//   return (
//     <UnstyledButton
//       type="button"
//       layerStyle="button.default"
//       display="inline-flex"
//       alignItems="center"
//       justifyContent="center"
//       flex="none"
//       width="[28px]"
//       height="[28px]"
//       borderRadius="sm"
//       {...props}
//     />
//   )
// }

/**
 * Button of the top bar with an icon and a label.
 * The font of `textStyle: control`, but not the style itself: its color would win over the layer style's
 * (the hover, pressed and disabled colors of `button.default`, the amber of `surface.warning`)
 */
export function TextButton(props: UnstyledButtonProps) {
  return (
    <UnstyledButton
      type="button"
      layerStyle="button.default"
      fontFamily="body"
      fontSize="sm"
      lineHeight="sm"
      fontWeight="medium"
      display="inline-flex"
      alignItems="center"
      flex="none"
      gap="1.5"
      height="[28px]"
      paddingInline="2"
      borderRadius="sm"
      {...props}
    />
  )
}

/** Scrollable body of a dock */
export const DockBody = styled('div', {
  base: {
    flex: '1',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
})

/**
 * The head of an inspector: stays at the top of its {@link DockBody} (padding 4, 3 on top) while the rest scrolls
 * under it, on the dock's own surface; a line under it once something has gone under it
 * (where the browser tells a stuck element, `scroll-state`; elsewhere no line)
 */
export function StickyHead({ children }: PropsWithChildren) {
  return (
    <StickyHeadBox>
      {children}
      <StuckLine aria-hidden />
    </StickyHeadBox>
  )
}

const StickyHeadBox = styled('header', {
  base: {
    position: 'sticky',
    // over the padding of the body too, so nothing shows above it
    top: '-3',
    zIndex: '1',
    marginTop: '-3',
    marginInline: '-4',
    paddingTop: '3',
    paddingInline: '4',
    paddingBottom: '2',
    backgroundColor: 'surface.default',
    containerType: 'scroll-state',
  },
})

const StuckLine = styled('div', {
  base: {
    position: 'absolute',
    insetInline: '0',
    bottom: '0',
    height: '[1px]',
    backgroundColor: 'transparent',
    transitionProperty: 'background-color',
    transitionDuration: '[150ms]',
    '@container scroll-state(stuck: top)': {
      backgroundColor: 'border.subtle',
    },
  },
})

export const Section = styled('section', {
  base: {
    marginBottom: '4',
  },
})

export const SectionTitle = styled('h2', {
  base: {
    // no browser margin above: inside a padded box (a stat) it would not collapse
    marginTop: '0',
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

/**
 * `createLink` gets a component with plain `<a>` props, not the Panda styled one:
 * comparing the link options with Panda style props takes TypeScript over ten seconds.
 */
function ListRowA(props: Omit<ComponentProps<'a'>, OmittedHTMLProps>) {
  return <ListRowAnchor {...props} />
}

export const RowLink = createLink(ListRowA)

/**
 * Row of a list that acts in place (another subject of the inspector): a button with the look of {@link RowLink}.
 * The layer style goes to the pattern itself, so its fills are not hidden by the reset.
 */
export function RowButton(props: UnstyledButtonProps) {
  return (
    <UnstyledButton
      type="button"
      layerStyle="listItem"
      textStyle="control"
      display="flex"
      alignItems="center"
      gap="2"
      width="full"
      minHeight="[30px]"
      paddingInline="2"
      paddingBlock="1"
      borderRadius="sm"
      textAlign="left"
      css={{ '& > span:first-child': { truncate: true, flex: '1' } }}
      {...props}
    />
  )
}

/** Two lines of a row: its title over a caption */
export const RowText = styled('span', {
  base: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: '0',
    '& > *': { truncate: true },
  },
  variants: {
    /**
     * The lines after the first wrap instead of being cut: for captions that are not shown anywhere else
     */
    wrap: {
      true: {
        '& > :not(:first-child)': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
      },
    },
  },
})

export const RowCaption = styled('span', {
  base: {
    textStyle: 'caption',
  },
})

/** Secondary text on the right of a row */
export const RowMeta = styled('span', {
  base: {
    textStyle: 'caption',
    color: 'text.subtle',
    flex: 'none',
  },
})

/** A thin vertical line between groups of controls in a bar */
export const Separator = styled('span', {
  base: {
    flex: 'none',
    width: '[1px]',
    height: '[16px]',
    marginInline: '0.5',
    backgroundColor: 'border.subtle',
  },
})

/**
 * The LikeC4 mark: four squares of the accent ramp. The light one is step 3, not 2 as on the site:
 * step 2 glares on the dark bar (11.4:1, the others 5.2 and 3.2) and fades on a white one (1.5:1)
 */
export function LikeC4Mark() {
  return (
    // a step further from the title than the title from its chevron
    <svg width="16" height="16" viewBox="0 0 22 22" aria-hidden="true" style={{ flex: 'none', marginInlineEnd: 4 }}>
      <rect x="1" y="1" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.4')} />
      <rect x="12" y="1" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.6')} />
      <rect x="1" y="12" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.6')} />
      <rect x="12" y="12" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.3')} />
    </svg>
  )
}
