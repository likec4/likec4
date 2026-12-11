import { defineSemanticTokens } from '@pandacss/dev'
import { black, dark, gray, value, white } from './value.ts'

/**
 * Text colors. Hierarchy comes from these steps and weight, never from uppercase.
 *
 * Steps, strongest to weakest: `display` → `heading` → `DEFAULT` → `dimmed` → `subtle`.
 * Status text lives in `status.*.fg`, accent text in `accent.light.text` and `accent.filled.text`.
 */
export const { text } = defineSemanticTokens.colors({
  text: {
    DEFAULT: value({
      description: 'Body text: descriptions, list rows, button labels. The default for any text on a surface',
      value: black,
      dark: dark[1],
    }),
    default: value({
      description: 'Same as `text`, for places where an explicit name reads better',
      value: '{colors.text}',
    }),
    display: value({
      description: 'Page titles, hero text, big numerals (h1/h2). In dark mode `#d4d4d4`, never full white',
      value: '{colors.text}',
      dark: dark[0],
    }),
    heading: value({
      description: 'Section and inspector headings (h3–h6)',
      value: 'color-mix(in srgb, {colors.text} 78%, {colors.text.dimmed})',
      dark: dark[0],
    }),
    bright: value({
      description: 'Maximum contrast (black / white). Only for hover of quiet actions and small emphasis, ' +
        'never for large text',
      value: black,
      dark: white,
    }),
    dimmed: value({
      description: 'Secondary text: captions, metadata, paths, inactive tabs and icons',
      value: gray[6],
      dark: dark[2],
    }),
    subtle: value({
      description: 'Non-essential text: placeholders, hints, separators. Never for anything the user must read',
      value: gray[5],
      dark: dark[3],
    }),
    disabled: value({
      description: 'Text and icons of disabled controls',
      value: gray[5],
      dark: dark[3],
    }),
    link: value({
      description: 'Inline links in prose and markdown',
      value: '{colors.likec4.accent.5}',
      dark: '{colors.likec4.accent.4}',
    }),
  },
})
