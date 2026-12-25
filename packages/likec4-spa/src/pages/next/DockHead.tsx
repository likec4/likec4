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
