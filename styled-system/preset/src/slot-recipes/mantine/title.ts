import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

/**
 * Mantine Title follows its `order` prop with text styles `h1`–`h6`.
 * These are for markdown-like content; UI titles use text styles `pageTitle` / `sectionTitle`.
 */
export const mantineTitle = defineSlotRecipe({
  description: 'Mantine Title: text style `h1`–`h6` by the `order` prop',
  slots: ['root'],
  className: mantineClassName('title'),
  jsx: [],
  base: {},
  variants: {
    order: {
      1: { root: { textStyle: 'h1' } },
      2: { root: { textStyle: 'h2' } },
      3: { root: { textStyle: 'h3' } },
      4: { root: { textStyle: 'h4' } },
      5: { root: { textStyle: 'h5' } },
      6: { root: { textStyle: 'h6' } },
    },
  },
  defaultVariants: {
    order: 1,
  },
  staticCss: ['*'],
})
