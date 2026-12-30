import type { ComponentPropsWithoutRef } from 'react'
import { css, cx } from '@likec4/styles/css'
import { navigationLink } from '@likec4/styles/recipes'
import { type NavLinkProps, NavLink } from '@mantine/core'
import { forwardRef } from 'react'

export interface NavigationLinkProps
  extends
    Omit<NavLinkProps, 'classNames' | 'component' | 'active' | 'variant' | 'color'>,
    Omit<ComponentPropsWithoutRef<'button'>, keyof NavLinkProps>
{
  truncateLabel?: boolean
  /**
   * Row is part of the open path (an open folder): marked expanded, gray `control` fill
   */
  expanded?: boolean
  /**
   * Row is the current item: activated, light accent.
   * Only one row per list should be current
   */
  current?: boolean
}

/**
 * Row of a navigation list: the `listItem` layer style on top of Mantine NavLink.
 */
const linkClasses = {
  root: css({
    layerStyle: 'listItem',
  }),
  // Labels are medium in every row: the current row stands out by the accent fill, not by weight
  label: css({
    fontWeight: 'medium',
  }),
  description: css({
    fontSize: 'xs',
    fontWeight: 'normal',
    color: 'text.dimmed',
  }),
}

export const NavigationLink = forwardRef<HTMLButtonElement, NavigationLinkProps>((
  { className, truncateLabel = true, expanded = false, current = false, ...others },
  ref,
) => {
  const recipe = navigationLink({
    truncateLabel,
  })
  return (
    <NavLink
      {...others}
      component="button"
      classNames={{
        ...recipe,
        root: cx(recipe.root, linkClasses.root),
        label: cx(recipe.label, linkClasses.label),
        description: cx(recipe.description, linkClasses.description),
      }}
      className={cx(
        'group',
        'mantine-active',
        className,
      )}
      {...(expanded && { 'aria-expanded': true })}
      {...(current && { 'aria-current': 'page' })}
      ref={ref}
    />
  )
})

NavigationLink.displayName = 'NavigationLink'
