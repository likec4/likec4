import { defineSlotRecipe } from '@pandacss/dev'
import { dropdownSearch, mantineClassName } from './_common.ts'

export const mantineCombobox = defineSlotRecipe({
  description: 'Mantine Combobox (Select, Autocomplete): popover surface, control hover; ' +
    'the keyboard-highlighted option is gray `control`, not the accent',
  slots: ['dropdown', 'search', 'option'],
  className: mantineClassName('combobox'),
  jsx: [],
  base: {
    dropdown: {
      layerStyle: 'surface.popover',
      '--popover-border-color': '{colors.border.subtle}',
    },
    search: dropdownSearch,
    option: {
      '&:not([data-combobox-disabled])': {
        _hover: {
          backgroundColor: 'control.hover',
        },
      },
      '&[data-combobox-selected]': {
        backgroundColor: 'control',
        color: 'text',
      },
    },
  },
  staticCss: ['*'],
})
