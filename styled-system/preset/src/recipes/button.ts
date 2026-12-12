import { defineRecipe } from '@pandacss/dev'
import { buttonReset } from '../pattens/unstyledButton'

/**
 * Button of the app shell: panel actions, toolbar buttons, tabs.
 * Composes text style `control` with layer style `button.<variant>` and adds sizes.
 * Resets the browser look first (the same reset as pattern `unstyledButton`).
 *
 * The "on" state (pressed toggle, current item) is set with `aria-pressed`, `aria-current`
 * or `data-activated`: it gets weight 500 and the active fill of the variant.
 */
export const button = defineRecipe({
  className: 'likec4-button',
  description: 'Button: default, accent (main action) and light variants',
  base: {
    ...buttonReset,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    gap: '1.5',
    textStyle: 'control',
    whiteSpace: 'nowrap',
    userSelect: 'none',
    borderRadius: 'sm',
    // No `transition` here. The `transition` utility sets only duration and easing, so
    // `transition-property` stays `all` and the CSS transition also animates `transform`.
    // Buttons in the navigation panel are Motion elements with `layout="position"`:
    // a CSS transition on `transform` lags Motion's counter-scale, and they stretch
    // while the panel resizes between views.
    _activated: {
      fontWeight: 'medium',
    },
    _disabled: {
      cursor: 'not-allowed',
    },
    _focusVisible: {
      outline: '2px solid {colors.border.focus}',
      outlineOffset: '1px',
    },
  },
  variants: {
    variant: {
      default: {
        layerStyle: 'button.default',
      },
      accent: {
        layerStyle: 'button.accent',
      },
      light: {
        layerStyle: 'button.light',
      },
    },
    size: {
      sm: {
        height: 'control.xxs',
        paddingInline: '2',
      },
      md: {
        height: 'control.xs',
        paddingInline: '2.5',
      },
    },
    iconOnly: {
      true: {
        paddingInline: '0',
        aspectRatio: '1',
      },
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'md',
  },
})
