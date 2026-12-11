import { styled } from '@likec4/styles/jsx'
import { createLink } from '@tanstack/react-router'

/** Panel docked over the diagram */
export const DockPanel = styled('div', {
  base: {
    layerStyle: 'surface.panel',
    position: 'absolute',
    zIndex: 'panel',
    pointerEvents: 'auto',
  },
})

/** Side dock: fades out when closed */
export const SideDock = styled('aside', {
  base: {
    layerStyle: 'surface.panel',
    position: 'absolute',
    zIndex: 'panel',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    transitionProperty: 'opacity',
    transitionDuration: '[200ms]',
    transitionTimingFunction: '[cubic-bezier(0.2, 0, 0, 1)]',
    '&[data-open=false]': {
      opacity: '[0]',
      pointerEvents: 'none',
    },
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
