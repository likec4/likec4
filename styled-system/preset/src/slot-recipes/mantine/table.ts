import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

export const mantineTable = defineSlotRecipe({
  description: 'Mantine Table: column headers as `caption` with medium weight (no uppercase, see DESIGN.md)',
  slots: ['th'],
  className: mantineClassName('table'),
  jsx: [],
  base: {
    th: {
      textStyle: 'caption',
      fontWeight: 'medium',
    },
  },
  staticCss: ['*'],
})
