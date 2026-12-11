import { defineSlotRecipe } from '@pandacss/dev'
import { dropdownSearch, mantineClassName } from './_common.ts'

export const mantineMenu = defineSlotRecipe({
  description: 'Mantine Menu: popover surface, control hover, subtle dividers',
  slots: ['dropdown', 'search', 'item', 'divider'],
  className: mantineClassName('menu'),
  jsx: [],
  base: {
    dropdown: {
      layerStyle: 'surface.popover',
      '--popover-border-color': '{colors.border.subtle}',
    },
    search: dropdownSearch,
    item: {
      '--menu-item-hover': '{colors.control.hover}',
    },
    divider: {
      borderColor: 'border.subtle',
    },
  },
  staticCss: ['*'],
})
