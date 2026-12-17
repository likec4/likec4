import { defineSemanticTokens } from '@pandacss/dev'
import { value, white } from './value.ts'

/**
 * The single accent (LikeC4 brand teal, `likec4.accent` ramp).
 *
 * Accent means selection and focus: the current navigation item, the selected row,
 * the main action. It is never decoration.
 *
 * Two variants, as in Mantine, each with the same roles:
 * - `filled`: solid accent background — primary buttons, active toggles, current step marker
 * - `light`: quiet accent tint — selected row, active chip, current item
 *
 * Roles: `DEFAULT` (background), `hover`, `active`, `text` (+`hover`), `border`.
 */
export const { accent } = defineSemanticTokens.colors({
  accent: {
    filled: {
      DEFAULT: value({
        description: 'Filled accent background: primary buttons, active toggles, current step marker. ' +
          'Text on it: `accent.filled.text`',
        value: '{colors.likec4.accent.6}',
      }),
      hover: value({
        description: 'Hover state of `accent.filled`: one step darker, white text stays ≥4.5:1',
        value: '{colors.likec4.accent.7}',
      }),
      active: value({
        description: 'Pressed / focused state of `accent.filled`',
        value: '{colors.likec4.accent.8}',
      }),
      text: {
        DEFAULT: value({
          description: 'Text and icons on `accent.filled`',
          value: white,
        }),
        hover: value({
          description: 'Text and icons on a hovered `accent.filled`',
          value: white,
        }),
      },
      border: value({
        description: 'Border of a filled accent element; also a solid accent indicator ' +
          '(selected item outline, active tab underline)',
        value: '{colors.likec4.accent.6}',
      }),
    },
    light: {
      DEFAULT: value({
        description: 'Quiet accent tint: selected row, active chip, current item. Text on it: `accent.light.text`',
        value: 'color-mix(in oklab, {colors.likec4.accent.6} 16%, transparent)',
        dark: 'color-mix(in oklab, {colors.likec4.accent.4} 20%, transparent)',
      }),
      hover: value({
        description: 'Hover state of `accent.light`',
        value: 'color-mix(in oklab, {colors.likec4.accent.6} 22%, transparent)',
        dark: 'color-mix(in oklab, {colors.likec4.accent.4} 26%, transparent)',
      }),
      active: value({
        description: 'Pressed state of `accent.light`',
        value: 'color-mix(in oklab, {colors.likec4.accent.6} 28%, transparent)',
        dark: 'color-mix(in oklab, {colors.likec4.accent.4} 32%, transparent)',
      }),
      text: {
        DEFAULT: value({
          description: 'Accent-colored text and icons, on `accent.light` or on any surface',
          value: '{colors.likec4.accent.7}',
          dark: '{colors.likec4.accent.2}',
        }),
        hover: value({
          description: 'Accent-colored text and icons on a hovered `accent.light`',
          value: '{colors.likec4.accent.8}',
          dark: '{colors.likec4.accent.1}',
        }),
        dimmed: value({
          description: 'Secondary text (captions, paths) on `accent.light`, ≥4.5:1 also on its hover. ' +
            'An activated `listItem` maps `text.dimmed` to it, so captions inside need no change',
          value: 'color-mix(in oklab, {colors.likec4.accent.7} 70%, {colors.text.dimmed})',
          dark: 'color-mix(in oklab, {colors.likec4.accent.2} 50%, {colors.text.dimmed})',
        }),
      },
      border: value({
        description: 'Border of a light accent element (chip, selected card): softer than `accent.filled.border`',
        value: 'color-mix(in oklab, {colors.likec4.accent.6} 40%, transparent)',
        dark: 'color-mix(in oklab, {colors.likec4.accent.4} 40%, transparent)',
      }),
    },
  },
})
