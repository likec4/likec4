import { styled } from '@likec4/styles/jsx'

/** A tab: the tab button and its close button on one fill */
export const TabGroup = styled('div', {
  base: {
    layerStyle: 'button.default',
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    flex: '[0 1 auto]',
    // a crowded bar shrinks the inactive tabs to the icon and two letters of the title, then it scrolls (`TabScroller`)
    minWidth: '[68px]',
    maxWidth: '[180px]',
    height: '[28px]',
    borderRadius: '[6px]',
    // the active tab: the fill of the layer style and a hairline
    '&[data-selected]': { flex: 'none', boxShadow: '[inset 0 0 0 1px var(--colors-border-subtle)]' },
    // the close button shows over the view icon
    '&:hover > [data-tab-close], & > [data-tab-close]:focus-visible': { opacity: '1', pointerEvents: 'auto' },
  },
})
