import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

export const mantinePopover = defineSlotRecipe({
  description: 'Mantine Popover: the `surface.popover` level (fill, hairline border, radius, shadow)',
  slots: ['dropdown'],
  className: mantineClassName('popover'),
  jsx: [],
  base: {
    dropdown: {
      layerStyle: 'surface.popover',
      '--popover-border-color': '{colors.border.subtle}',
    },
  },
  staticCss: ['*'],
})
