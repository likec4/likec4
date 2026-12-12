import { defineSemanticTokens } from '@pandacss/dev'
import { dark, gray, value, white } from './value.ts'

/**
 * Surfaces are backgrounds. A component picks a surface level, not a raw color.
 *
 * Levels, bottom to top: `canvas` → `default` → `popover`.
 * Everything else (`sunken`, `field`, `hover`, `selected`) is relative to `default`.
 */
export const { surface } = defineSemanticTokens.colors({
  surface: {
    canvas: value({
      description: 'Bottom layer: the diagram canvas and full-page backgrounds. Never use for panels',
      value: '#f7f7f8',
      dark: dark[9],
    }),
    default: value({
      description: 'Base UI surface: side panels, inspector, cards, overlays. ' +
        'Text on it: `text.*`; borders: `border.subtle` / `border.default`',
      value: white,
      dark: dark[7],
    }),
    popover: value({
      description: 'Raised above `default`: menus, dropdowns, link previews. ' +
        'Light: same color as `default`, elevation comes from the shadow. Dark: a step lighter, ' +
        'because a shadow does not read on a dark background. Pair with layer style `surface.popover`',
      value: '{colors.surface.default}',
      dark: '#242424',
    }),
    sunken: {
      DEFAULT: value({
        description: 'Inset into `default`: wells, sidebars inside a card, tab bars, table headers, inline chips. ' +
          'Darker than `default` in both themes, so it reads as recessed; in dark mode it sits between ' +
          '`default` and `canvas`',
        value: gray[0],
        dark: dark[8],
      }),
      hover: value({
        description: 'Hover state of an interactive `surface.sunken` element: a step lighter than it',
        value: gray[1],
        dark: '#232323',
      }),
      border: value({
        description: 'Border around a `surface.sunken` element',
        value: '{colors.border.subtle}',
      }),
    },
    field: {
      DEFAULT: value({
        description: 'Fill of inputs, selects and textareas. Scoped role, not a general surface level. ' +
          'Dark: translucent, so a field stays a step lighter on a panel and on a popover. ' +
          'Form inputs also get `border.field`; a search field inside a menu does not need it',
        value: gray[1],
        dark: 'rgba(255,255,255,0.05)',
      }),
      hover: value({
        description: 'Hover state of `surface.field`',
        value: `color-mix(in oklab, ${gray[1]} 10%, ${gray[2]})`,
        dark: 'rgba(255,255,255,0.08)',
      }),
    },
    hover: value({
      description:
        'Hovered row or list item. Translucent, so it shows on any surface (`default`, `field`, `canvas`). ' +
        'Selected item uses `surface.selected`',
      value: 'rgba(0,0,0,0.04)',
      dark: 'rgba(255,255,255,0.06)',
    }),
    selected: value({
      description: 'Selected or current row / list item: a quiet accent tint (`accent.light`). ' +
        'Text on it: `accent.light.text`. Keep the selection border solid (`accent.filled.border`)',
      value: '{colors.accent.light}',
    }),
    disabled: value({
      description: 'Background of a disabled control. Text on it: `text.disabled`',
      value: gray[1],
      dark: dark[6],
    }),
    code: value({
      description: 'Background of inline code and code blocks',
      value: gray[2],
      dark: '{colors.surface.sunken}',
    }),
    backdrop: value({
      description: 'Backdrop behind modal overlays, used with opacity. Never as a surface for content',
      value: `rgb(15 15 15)`,
      dark: `rgb(34 34 34)`,
    }),
  },
})
