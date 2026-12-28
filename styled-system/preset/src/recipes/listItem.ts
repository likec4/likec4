import { defineRecipe } from '@pandacss/dev'

/**
 * Row of a list: search results, elements, views, relationships.
 * Composes text style `control` with layer style `listItem` and adds sizes.
 *
 * The selected / current row is set with `aria-selected`, `aria-current`
 * or `data-selected`: it gets the light accent and weight 500.
 *
 * No transition: the pointer crosses many rows at once, and fading fills make the list flicker.
 */
export const listItem = defineRecipe({
  className: 'likec4-list-item',
  description: 'List row with hover and selected states',
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    width: '100%',
    minWidth: '0',
    textAlign: 'start',
    textStyle: 'control',
    layerStyle: 'listItem',
    border: 'none',
    borderRadius: 'sm',
    cursor: 'pointer',
    _activated: {
      fontWeight: 'medium',
    },
    _disabled: {
      cursor: 'not-allowed',
    },
    _focusVisible: {
      outline: '2px solid {colors.border.focus}',
      outlineOffset: '-2px',
    },
  },
  variants: {
    size: {
      sm: {
        minHeight: 'control.xs',
        paddingInline: '2',
        paddingBlock: '1',
      },
      md: {
        minHeight: 'control.sm',
        paddingInline: '2.5',
        paddingBlock: '1.5',
      },
    },
  },
  defaultVariants: {
    size: 'md',
  },
})
