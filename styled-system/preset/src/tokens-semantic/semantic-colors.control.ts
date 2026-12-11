import { defineSemanticTokens } from '@pandacss/dev'
import { gray, value } from './value.ts'

/**
 * Neutral colors of controls: anything you click or select — buttons, tabs, toggles, icon buttons, list rows.
 * Prefer recipes `button` (variant `default`) and `listItem`, they combine these tokens.
 *
 * Same naming as `accent`: the token itself is the background, `text` is the color on it.
 * Hover is the surface hover tint (`surface.hover`); the "on" fill is one step stronger than hover.
 * The main action uses `accent.filled`; warning actions use `status.warning.*`.
 */
export const { control } = defineSemanticTokens.colors({
  control: {
    DEFAULT: value({
      description: 'Gray fill of a control: the "on" state (pressed toggle, current tab) or a filled gray button. ' +
        'One step stronger than `control.hover`. Translucent, like the hover',
      value: 'rgba(0,0,0,0.08)',
      dark: 'rgba(255,255,255,0.09)',
    }),
    hover: value({
      description: 'Background of a hovered control. Same as `surface.hover`',
      value: '{colors.surface.hover}',
    }),
    text: {
      DEFAULT: value({
        description: 'Icon and label of a control',
        value: '{colors.text.default/90}',
      }),
      hover: value({
        description: 'Icon and label of a hovered control',
        value: '{colors.text.bright}',
      }),
      disabled: value({
        description: 'Icon and label of a disabled control',
        value: '{colors.text.disabled}',
      }),
    },
  },
})
