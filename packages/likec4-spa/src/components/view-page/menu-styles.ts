import { css, cx } from '@likec4/styles/css'
import { listItem } from '@likec4/styles/recipes'

/**
 * Row of a header menu (Mantine `MenuItem`) styled as a `listItem`.
 *
 * Mantine highlights the item under the keyboard with `:focus` (arrow keys between items)
 * or `data-menu-active` (arrow keys in `Menu.Search`). The recipe overrides Mantine's own item
 * background, so these states get the recipe's hover colors here, keeping the accent hover
 * on the current row (`data-current`).
 */
export const menuRowClass: string = cx(
  listItem({ size: 'sm' }),
  css({
    '&:is(:focus, [data-menu-active])': {
      backgroundColor: 'control.hover',
    },
    '&:is(:focus, [data-menu-active]):is([data-current])': {
      backgroundColor: 'accent.light.hover',
    },
  }),
)

/**
 * Group label inside a header menu (Mantine `MenuLabel`).
 */
export const menuLabelClass: string = css({
  textStyle: 'caption',
})
