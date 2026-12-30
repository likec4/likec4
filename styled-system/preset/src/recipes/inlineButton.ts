import { defineRecipe } from '@pandacss/dev'
import { buttonReset } from '../pattens/unstyledButton'

/**
 * A name or a value in the text that acts: an element to show, a value to search by.
 * The font is of the text around it. It has no padding, to stay on the line of that text:
 * on hover the fill goes past it by an outline of the same color.
 *
 * Do not set `color` or `textStyle` (it has a color too) next to it: they win over the recipe with its hover.
 */
export const inlineButton = defineRecipe({
  className: 'likec4-inline-button',
  description: 'Name or value inside text that acts as a button or a link: fill and bright text on hover',
  base: {
    ...buttonReset,
    font: 'inherit',
    letterSpacing: 'inherit',
    minWidth: '0',
    maxWidth: '100%',
    borderRadius: 'xs',
    color: 'control.text',
    backgroundColor: 'transparent',
    _hover: {
      color: 'control.text.hover',
      backgroundColor: 'control.hover',
      outlineStyle: 'solid',
      outlineColor: 'control.hover',
      outlineWidth: 'extra',
    },
    // the same properties as on hover, so the focus ring wins when both apply
    _focusVisible: {
      outlineStyle: 'solid',
      outlineColor: 'border.focus',
      outlineWidth: 'strong',
      outlineOffset: '2px',
    },
  },
  variants: {
    dimmed: {
      true: {
        color: 'text.dimmed',
        _hover: { color: 'control.text.hover' },
        // the row around it (`group`) is hovered: the name shows that it acts
        _groupHover: {
          color: 'control.text',
          _hover: { color: 'control.text.hover' },
        },
      },
    },
  },
  // Components wrap it under their own names, which Panda does not track: emit every variant
  staticCss: ['*'],
})
