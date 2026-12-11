import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

export const mantineInput = defineSlotRecipe({
  description: 'Mantine Input: `border.field` for the default variant. ' +
    'Mantine takes the border from its own gray palette, bypassing the CSS variables resolver. ' +
    'The error state keeps Mantine border (mapped to status via --mantine-color-error)',
  slots: ['wrapper'],
  className: mantineClassName('input'),
  jsx: [],
  base: {},
  variants: {
    variant: {
      default: {
        wrapper: {
          '&:not([data-error])': {
            '--input-bd': '{colors.border.field}',
          },
        },
      },
      filled: {},
      unstyled: {},
    },
  },
  defaultVariants: {
    variant: 'default',
  },
  staticCss: ['*'],
})
