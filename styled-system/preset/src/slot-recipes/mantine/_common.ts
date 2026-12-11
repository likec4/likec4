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
