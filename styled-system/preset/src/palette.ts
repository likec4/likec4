import type { Shades } from './helpers.ts'

/**
 * Dark neutral ramp, replaces Mantine's default `dark` palette.
 *
 * One step darker than Mantine's: the canvas is `#161616` and panels are `#1e1e1e`,
 * separated by a hairline border, not by a big jump in lightness.
 * Text steps in dark mode: heading `[0]` 11.2:1, body `[1]` 8.4:1, secondary `[2]` 5.0:1 on `[7]`.
 *
 * Mantine reads the same ramp (see `LikeC4MantineProvider`), so its components follow:
 * body `[7]`, inputs and default buttons `[6]`, hover `[5]`, borders `[4]`.
 */
export const darkRamp: Shades = [
  '#d4d4d4', // 0 heading text
  '#b8b8b8', // 1 body text
  '#8c8c8c', // 2 secondary text
  '#696969', // 3 non-essential text, strong border
  '#424242', // 4 border
  '#333333', // 5 hover, field hover
  '#262626', // 6 field, card on panel
  '#1e1e1e', // 7 panel (surface.default)
  '#1a1a1a', // 8
  '#161616', // 9 canvas (surface.canvas)
]
