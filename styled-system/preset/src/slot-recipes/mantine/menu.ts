import { defineSlotRecipe } from '@pandacss/dev'
import { dropdownSearch, mantineClassName } from './_common.ts'

export const mantineMenu = defineSlotRecipe({
  description: 'Mantine Menu: popover surface, control hover (also under the keyboard), subtle dividers',
  slots: ['dropdown', 'search', 'item', 'itemLabel', 'itemSection', 'divider'],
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
      // Mantine marks the item under the keyboard with :focus (arrows between items)
      // or data-menu-active (arrows in Menu.Search). Repeat its hover here,
      // so items styled with the listItem recipe keep it.
      '&:is(:focus, [data-menu-active]):not(:disabled, [data-disabled])': {
        backgroundColor: 'control.hover',
        _activated: {
          backgroundColor: 'accent.light.hover',
        },
      },
    },
    itemLabel: {
      fontWeight: '450',
      [`.likec4-mnt-menu__item:is([data-current="true"]) &`]: {
        fontWeight: '500',
      },
    },
    itemSection: {
      '&[data-position="right"]': {
        textStyle: 'caption',
      },
    },
    divider: {
      borderColor: 'border.subtle',
    },
  },
  staticCss: ['*'],
})
