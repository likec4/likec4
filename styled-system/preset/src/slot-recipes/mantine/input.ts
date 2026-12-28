import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

export const mantineInput = defineSlotRecipe({
  description: 'Mantine Input: `border.field` for the default variant. ' +
    'Mantine takes the border from its own gray palette, bypassing the CSS variables resolver. ' +
    'Error and success states keep Mantine border (mapped to status via --mantine-color-error / -success)',
  slots: ['wrapper'],
  className: mantineClassName('input'),
  jsx: [],
  base: {},
  variants: {
    variant: {
      default: {
        wrapper: {
          '&:not([data-error], [data-success])': {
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
