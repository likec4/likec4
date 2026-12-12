import { defineTokens } from '@pandacss/dev'
import { mapToObj } from 'remeda'
import { defaultMantineColors } from '../generated'
import { type Shades, ramp } from '../helpers'
import { darkRamp } from '../palette'

/**
 * The LikeC4 accent, derived from the logo mark.
 *
 * Index 4 is the logo mark `#5E98AF`. Lightness steps are even in OKLCH (index 3 was
 * darkened from `#97c2d3` to close the gap to 4). Fills use index 6 (`#34748d`, white
 * text 5.2:1), hover 7 and active 8 in both themes. In dark mode accent text moves
 * *up* the ramp (2 and 1), tints are mixed from index 4.
 */
const likec4Accent = ramp([
  '#eff7fa',
  '#ddedf4',
  '#bcdae6',
  '#7db1c5',
  '#5e98af',
  '#4587a1',
  '#34748d',
  '#2a637a',
  '#205165',
  '#184253',
])

function createMantineColors<T extends string>(
  name: T,
  shades: Shades,
): Record<`${T}[${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}]`, { description: string; value: string }> {
  return mapToObj(shades, (color, idx) => [
    `${name}[${idx}]`,
    {
      description: `Mantine color ${name}.${idx}`,
      value: color,
    },
  ])
}

export const colors = defineTokens.colors({
  mantine: {
    ...createMantineColors('gray', defaultMantineColors.gray),
    ...createMantineColors('dark', darkRamp),
    ...createMantineColors('orange', defaultMantineColors.orange),
    ...createMantineColors('yellow', defaultMantineColors.yellow),
  },
  // mantine: generated.colors.mantine,
  // For typesafety, otherwise wrap with []
  transparent: { value: 'transparent' },
  // For fill: none
  none: { value: 'none' },
  inherit: { value: 'inherit' },
  current: { value: 'current' },
  currentColor: { value: 'currentColor' },
  white: { value: '#fff' },
  black: { value: '#000' },
  likec4: {
    accent: {
      DEFAULT: likec4Accent[6],
      ...likec4Accent,
    },
  },
})
