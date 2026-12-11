import type { DefaultTagColors } from '../defaults/types.ts'
import {
  amber,
  amberDark,
  blue,
  blueDark,
  crimson,
  crimsonDark,
  grass,
  grassDark,
  indigo,
  indigoDark,
  lime,
  limeDark,
  orange,
  orangeDark,
  pink,
  pinkDark,
  purple,
  purpleDark,
  red,
  redDark,
  ruby,
  rubyDark,
  teal,
  tealDark,
  tomato,
  tomatoDark,
  violet,
  violetDark,
  yellow,
  yellowDark,
} from '@radix-ui/colors'
import { type ColorToken, value } from './value.ts'

/**
 * Semantic tokens of a default tag color.
 * Mirrors the shape of `likec4.tag`: the token itself is the background, then `hover`, `border`, `text`.
 */
export type TagColorTokens = {
  DEFAULT: ColorToken
  hover: ColorToken
  border: ColorToken
  text: ColorToken
}

/**
 * Radix grades used by tags
 */
type Grade = 8 | 9 | 10 | 12

type RadixScale<N extends string> = {
  [key in `${N}${Grade}`]: string
}

/**
 * Colors that are light at radix grade 9 and need dark text in both color modes.
 */
const withDarkText: ReadonlySet<string> = new Set<DefaultTagColors>(['grass', 'lime', 'yellow', 'amber'])

function tagColorTokens<N extends DefaultTagColors>(
  name: N,
  light: RadixScale<N>,
  dark: RadixScale<N>,
): TagColorTokens {
  const grade = (g: Grade, description: string) =>
    value({
      description,
      value: light[`${name}${g}`],
      dark: dark[`${name}${g}`],
    })
  return {
    DEFAULT: grade(9, `Background of a model tag with color ${name}`),
    hover: grade(10, `Hovered background of a model tag with color ${name}`),
    border: grade(8, `Border of a model tag with color ${name}`),
    text: withDarkText.has(name)
      ? value({ description: `Text of a model tag with color ${name}`, value: 'rgba(0 0 0 / 0.85)' })
      : grade(12, `Text of a model tag with color ${name}`),
  }
}

/**
 * Semantic tokens for default tag colors, spread into `likec4.tag`:
 * `likec4.tag.<color>`, `likec4.tag.<color>.hover`, `likec4.tag.<color>.border`, `likec4.tag.<color>.text`
 */
export const tagColors = {
  tomato: tagColorTokens('tomato', tomato, tomatoDark),
  grass: tagColorTokens('grass', grass, grassDark),
  blue: tagColorTokens('blue', blue, blueDark),
  ruby: tagColorTokens('ruby', ruby, rubyDark),
  orange: tagColorTokens('orange', orange, orangeDark),
  indigo: tagColorTokens('indigo', indigo, indigoDark),
  pink: tagColorTokens('pink', pink, pinkDark),
  teal: tagColorTokens('teal', teal, tealDark),
  purple: tagColorTokens('purple', purple, purpleDark),
  amber: tagColorTokens('amber', amber, amberDark),
  crimson: tagColorTokens('crimson', crimson, crimsonDark),
  red: tagColorTokens('red', red, redDark),
  lime: tagColorTokens('lime', lime, limeDark),
  yellow: tagColorTokens('yellow', yellow, yellowDark),
  violet: tagColorTokens('violet', violet, violetDark),
} satisfies Record<DefaultTagColors, TagColorTokens>
