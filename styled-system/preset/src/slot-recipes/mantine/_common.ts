/**
 * Overrides for Mantine components, applied through `classNames` in the Mantine theme
 * (`packages/diagram/src/LikeC4MantineProvider.tsx`).
 *
 * Slots are named after the component's Mantine Styles API, so a recipe call returns exactly the object
 * `Component.extend({ classNames })` expects. Variants mirror component props: the theme passes them from
 * `classNames: (theme, props) => recipe({ ... })`.
 *
 * These rules live in the `recipes` layer: above Mantine's own styles, below `css()` in components,
 * so a component can always refine the theme.
 */
export const mantineClassName = (component: string) => `likec4-mnt-${component}`

/**
 * The search field Mantine pins to the top of a dropdown (Menu.Search, Combobox.Search).
 * It is pulled to the dropdown edges, so it takes the dropdown's top corners and fill:
 * no own background, a hairline under it.
 */
export const dropdownSearch = {
  backgroundColor: 'transparent',
  borderColor: 'border.subtle',
  _focus: {
    borderColor: 'border.subtle',
  },
  borderStartStartRadius: 'calc({radii.popover} - 1px)',
  borderStartEndRadius: 'calc({radii.popover} - 1px)',
} as const
