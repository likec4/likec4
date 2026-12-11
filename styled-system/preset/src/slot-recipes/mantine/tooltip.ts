import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

export const mantineTooltip = defineSlotRecipe({
  description: 'Mantine Tooltip: dark tooltip in both themes; in dark mode it sits on `surface.canvas` ' +
    'with a hairline border, so it separates from panels',
  slots: ['tooltip'],
  className: mantineClassName('tooltip'),
  jsx: [],
  base: {
    tooltip: {
      boxShadow: {
        base: 'sm',
        _dark: 'lg',
      },
      _dark: {
        backgroundColor: 'surface.canvas',
        border: 'subtle',
      },
    },
  },
  staticCss: ['*'],
})
