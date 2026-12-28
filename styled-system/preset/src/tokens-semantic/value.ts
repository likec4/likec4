import type { SemanticToken, TokenDataTypes } from '@pandacss/types'
import { defaultMantineColors } from '../generated'
import { darkRamp } from '../palette'

export const { gray, orange, green, yellow, red } = defaultMantineColors
export const dark = darkRamp

export const white = '#ffffff'
export const black = '#000000'

export type ColorToken = SemanticToken<TokenDataTypes['colors'], 'base' | '_dark'>

type ValueArg = {
  /**
   * Where and why to use the token, and what it pairs with.
   * Shown in IDE completions and in the generated token types.
   */
  description?: string
  /**
   * Light (base) value
   */
  value: string
  /**
   * Dark value, omit when it is the same as light
   */
  dark?: string
  /**
   * Marks the token as deprecated, the string says what to use instead
   */
  deprecated?: string
}

/**
 * Defines a color semantic token with an optional dark value.
 */
export function value(base: string): ColorToken
export function value(base: string, dark: string): ColorToken
export function value(value: ValueArg): ColorToken
export function value(
  arg1: string | ValueArg,
  arg2?: string,
): ColorToken {
  const { value, dark, ...rest } = typeof arg1 === 'string' ? { value: arg1, dark: arg2 } : arg1
  return ({
    ...rest,
    value: dark ?
      {
        base: value,
        _dark: dark,
      } :
      value,
  })
}

/**
 * Deprecated alias of another semantic token.
 * Resolves to exactly the same value as the target.
 *
 * @param target token path, e.g. `surface.default`
 */
export function alias(target: string): ColorToken {
  return {
    description: `Deprecated, use \`${target}\``,
    deprecated: `use ${target}`,
    value: `{colors.${target}}`,
  }
}

/**
 * Deprecated token without an exact replacement.
 * Keeps its own value until the consumers are migrated.
 *
 * @param replacement what to use instead, migrating changes the look slightly
 */
export function legacy(replacement: string, val: string | Omit<ValueArg, 'deprecated' | 'description'>): ColorToken {
  const arg = typeof val === 'string' ? { value: val } : val
  return value({
    ...arg,
    description: `Deprecated, use \`${replacement}\` (not an exact match, the look changes slightly)`,
    deprecated: `use ${replacement}`,
  })
}
