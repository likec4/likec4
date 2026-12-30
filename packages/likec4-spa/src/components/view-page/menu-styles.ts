import { css } from '@likec4/styles/css'
import { listItem } from '@likec4/styles/recipes'

/**
 * Row of a header menu (Mantine `MenuItem`) styled as a `listItem`.
 * The keyboard highlight (`:focus`, `data-menu-active`) comes from the `mantineMenu` recipe.
 */
export const menuRowClass: string = listItem({ size: 'sm' })

/**
 * Group label inside a header menu (Mantine `MenuLabel`).
 */
export const menuLabelClass: string = css({
  textStyle: 'caption',
  // in line with the rows
  paddingInline: '2',
})
