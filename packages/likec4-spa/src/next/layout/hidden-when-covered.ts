/**
 * A part of the shell while a layer (the relationships) covers it: out of sight, of the tab order and of the
 * accessibility tree, but still in its place, so the diagram behind keeps the area it fits into.
 * The part transitions `opacity` and `visibility`
 */
export const hiddenWhenCovered = {
  '[data-covered] > &': {
    opacity: '0',
    visibility: 'hidden',
    transitionDelay: '0',
  },
} as const

/**
 * A tool of the diagram while a doc is in place of it: as {@link hiddenWhenCovered}
 */
export const hiddenUnderDoc = {
  '[data-doc] > &': hiddenWhenCovered['[data-covered] > &'],
} as const
