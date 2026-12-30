import type { PropsWithChildren } from 'react'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'

/** A row over the content of the left dock: what it switches */
export const DockHead = styled('div', {
  base: {
    display: 'flex',
    gap: '1',
    padding: '1.5',
    borderBottomWidth: 'default',
    borderBottomStyle: 'solid',
    borderColor: 'border.subtle',
  },
})

/**
 * One of the choices of a {@link DockHead}, they share its width.
 * The current one is set with `aria-selected` (a tab) or `aria-pressed`.
 */
export const DockHeadButton = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    textStyle: 'control',
    fontWeight: 'medium',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: '1',
    height: '[26px]',
    borderRadius: 'sm',
  }),
}, {
  defaultProps: { type: 'button' },
})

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
 *
 * @param divided the line is there from the start: the head ends with tabs, what they switch is under the line
 */
export function StickyHead({ divided = false, children }: PropsWithChildren<{ divided?: boolean }>) {
  return (
    <StickyHeadBox>
      {children}
      <StuckLine aria-hidden always={divided} />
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
  variants: {
    always: {
      true: { backgroundColor: 'border.subtle' },
    },
  },
})
