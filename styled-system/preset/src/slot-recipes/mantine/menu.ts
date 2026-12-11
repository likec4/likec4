import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

export const mantineMenu = defineSlotRecipe({
  description: 'Mantine Menu: popover surface, control hover, subtle dividers',
  slots: ['dropdown', 'item', 'divider'],
  className: mantineClassName('menu'),
  jsx: [],
  base: {
    dropdown: {
      layerStyle: 'surface.popover',
      '--popover-border-color': '{colors.border.subtle}',
    },
    item: {
      '--menu-item-hover': '{colors.control.hover}',
    },
    divider: {
      borderColor: 'border.subtle',
    },
  },
  staticCss: ['*'],
})
