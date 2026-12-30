import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

export const mantineCard = defineSlotRecipe({
  description: 'Mantine Card and Paper: panel surface',
  slots: ['root'],
  className: mantineClassName('card'),
  jsx: [],
  base: {
    root: {
      backgroundColor: 'surface.default',
    },
  },
  staticCss: ['*'],
})
