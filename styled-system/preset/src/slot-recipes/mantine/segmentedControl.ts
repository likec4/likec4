import { defineSlotRecipe } from '@pandacss/dev'
import { mantineClassName } from './_common.ts'

export const mantineSegmentedControl = defineSlotRecipe({
  description: 'Mantine SegmentedControl: size `xs` (panel toolbars) matches the height of the buttons beside it',
  slots: ['root', 'indicator'],
  className: mantineClassName('segmented-control'),
  jsx: [],
  base: {},
  variants: {
    size: {
      xs: {
        // Mantine pads the root by 4px at every size: the control grew taller than the buttons next to it
        root: {
          padding: '0.5',
        },
        // Concentric with the root: its radius minus the 2px padding
        indicator: {
          borderRadius: 'calc({radii.sm} - 2px)',
        },
      },
    },
  },
  staticCss: ['*'],
})
