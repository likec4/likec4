import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

export const mantineCode = defineSlotRecipe({
  description: 'Mantine Code: `surface.code` background',
  slots: ['root'],
  className: mantineClassName('code'),
  jsx: [],
  base: {
    root: {
      backgroundColor: 'surface.code',
    },
  },
  staticCss: ['*'],
})
