import { defineSemanticTokens } from '@pandacss/dev'
import { alpha } from '../helpers.ts'
import { black, green, orange, red, value, white, yellow } from './value.ts'

/**
 * Status colors: success, warning, danger. Status is one of the few reasons for color in the UI
 * (layout drift, diff changes, errors). Each status has the same roles:
 *
 * Same naming as `accent`: the token itself is the background, `text` is the color on it.
 * - `filled`: strong marks — frames, outlines, dots, badges; `filled.text` for text on a badge
 * - `light`: tinted background; `light.text` is status text and icons, readable on it and on `surface.default`
 */
export const { status, mark } = defineSemanticTokens.colors({
  status: {
    success: {
      filled: {
        DEFAULT: value({
          description: 'Success marks: frames, outlines, dots, badges. White text on it ≥4.5:1',
          value: '#237a35',
        }),
        text: value({
          description: 'Text and icons on `status.success.filled`',
          value: white,
        }),
      },
      light: {
        DEFAULT: value({
          description: 'Tinted success background. Text on it: `status.success.light.text`',
          value: alpha(green[1], 90),
          dark: alpha(green[9], 15),
        }),
        text: value({
          description: 'Success text and icons. Readable on `surface.default` and `status.success.light`',
          value: `color-mix(in oklab, ${green[8]} 70%, ${black})`,
          dark: `color-mix(in oklab, ${green[8]} 50%, ${white})`,
        }),
      },
    },
    warning: {
      filled: {
        DEFAULT: value({
          description: 'Warning marks: frames, outlines, dots, badges (manual layout drift). ' +
            'Amber, so it never reads as danger',
          value: '#b45f06',
          dark: yellow[7],
        }),
        hover: value({
          description: 'Hover state of `status.warning.filled`: darker, so the text keeps its contrast',
          value: `color-mix(in oklab, #b45f06 88%, ${black})`,
          dark: yellow[8],
        }),
        text: value({
          description: 'Text and icons on `status.warning.filled`: white in light mode, near-black in dark mode',
          value: white,
          dark: '#1a1a1a',
        }),
      },
      light: {
        DEFAULT: value({
          description: 'Tinted warning background, e.g. a warning action. Text on it: `status.warning.light.text`',
          value: alpha(orange[1], 90),
          dark: alpha(yellow[7], 12),
        }),
        hover: value({
          description: 'Hover state of `status.warning.light`',
          value: alpha(orange[3], 70),
          dark: alpha(yellow[7], 20),
        }),
        text: value({
          description: 'Warning text and icons, ≥4.5:1 on `surface.default` and `status.warning.light`',
          value: `color-mix(in oklab, #b45f06 75%, ${black})`,
          dark: `color-mix(in oklab, ${yellow[7]} 50%, ${white})`,
        }),
      },
    },
    danger: {
      filled: {
        DEFAULT: value({
          description: 'Error marks: frames, outlines, dots, badges. Darker than the red / tomato tags',
          value: red[9],
        }),
        text: value({
          description: 'Text and icons on `status.danger.filled`',
          value: white,
        }),
      },
      light: {
        DEFAULT: value({
          description: 'Tinted error background. Text on it: `status.danger.light.text`',
          value: alpha(red[1], 90),
          dark: alpha(red[9], 15),
        }),
        text: value({
          description: 'Error text and icons. Readable on `surface.default` and `status.danger.light`',
          value: `color-mix(in oklab, ${red[8]} 70%, ${black})`,
          dark: `color-mix(in oklab, ${red[8]} 50%, ${white})`,
        }),
      },
    },
  },

  mark: {
    DEFAULT: value({
      description: 'Highlighted text: search matches, `<mark>`. Text on it: `mark.text`. Not a status color',
      value: yellow[2],
      dark: yellow[5],
    }),
    text: value({
      description: 'Text on `mark`',
      value: black,
    }),
  },
})
