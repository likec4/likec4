import type { ViewId } from '@likec4/core/types'
import { filterProjects, projectSearchHighlights } from '@likec4/diagram'
import { css, cx } from '@likec4/styles/css'
import { button } from '@likec4/styles/recipes'
import {
  Highlight,
  Menu,
  MenuDivider,
  MenuDropdown,
  MenuItem,
  MenuSearch,
  MenuTarget,
  ScrollArea,
} from '@mantine/core'
import { IconChevronDown, IconSearch } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useLikeC4Projects } from 'likec4:projects'
import { memo, useState } from 'react'
import { useCurrentProject } from '../../hooks'
import { menuRowClass } from './menu-styles'

/**
 * Menu target: a default shell button, hidden on narrow screens like the rest of the header.
 */
const targetClass = cx(
  button({ size: 'md' }),
  css({
    hideBelow: 'md',
    maxWidth: '[250px]',
  }),
)

const targetLabelClass = css({
  truncate: true,
})

const chevronClass = css({
  boxSize: 'icon.sm',
  color: 'text.dimmed',
})

const searchInputClass = css({
  textStyle: 'control',
  minWidth: '[300px]',
})

const searchIconClass = css({
  boxSize: 'icon.sm',
})

// block: Mantine wraps the label in a block, so an inline span would ignore maxWidth
const rowTitleClass = css({
  display: 'block',
  truncate: true,
  maxWidth: '[300px]',
})

/**
 * On the current row `caption` takes `accent.light.text.dimmed` from the `listItem` layer style.
 */
const rowPathClass = css({
  textStyle: 'caption',
  truncate: true,
  maxWidth: '[250px]',
})

const emptyClass = css({
  textStyle: 'caption',
  paddingInline: '2',
  paddingBlock: '1.5',
})

/**
 * Search matches use the `mark` tokens instead of Mantine's yellow palette.
 */
const highlightClass = css({
  '& mark': {
    backgroundColor: 'mark',
    color: 'mark.text',
  },
})

export const SelectProject = memo(() => {
  const projects = useLikeC4Projects()
  const currentProject = useCurrentProject()
  const [search, setSearch] = useState('')

  if (projects.length < 2) return null

  const found = filterProjects(projects, search)
  const highlight = projectSearchHighlights(search)

  return (
    <Menu
      width={'max-content'}
      trigger="click"
      position="bottom-start">
      <MenuTarget>
        <button type="button" className={targetClass}>
          <span className={targetLabelClass}>{currentProject.title ?? currentProject.id}</span>
          <IconChevronDown className={chevronClass} />
        </button>
      </MenuTarget>

      <MenuDropdown>
        <MenuSearch
          classNames={{ input: searchInputClass }}
          placeholder={`Search ${projects.length} projects (* wildcard)`}
          leftSection={<IconSearch className={searchIconClass} />}
          value={search}
          onChange={e => setSearch(e.currentTarget.value)}
        />
        <MenuItem
          className={menuRowClass}
          renderRoot={(props) => (
            <Link
              {...(props as {})}
              to={'/projects/'}
            />
          )}
        >
          Overview
        </MenuItem>
        <MenuDivider />
        <ScrollArea.Autosize mah={'min(65vh, 560px)'} type="auto">
          {found.length === 0 && <div className={emptyClass}>No matching project</div>}
          {found.map(({ id, title, path }) => (
            <MenuItem
              key={id}
              className={menuRowClass}
              data-current={currentProject.id === id || undefined}
              renderRoot={(props) => (
                <Link
                  {...(props as {})}
                  to={'/project/$projectId/view/$viewId/'}
                  params={{
                    projectId: id,
                    viewId: 'index' as ViewId,
                  }}
                />
              )}
              rightSection={!!path && (
                <span className={rowPathClass}>
                  <Highlight component="span" highlight={highlight} inherit className={highlightClass}>
                    {path}
                  </Highlight>
                </span>
              )}
            >
              <span className={rowTitleClass}>
                <Highlight component="span" highlight={highlight} inherit className={highlightClass}>
                  {title ?? id}
                </Highlight>
              </span>
            </MenuItem>
          ))}
        </ScrollArea.Autosize>
      </MenuDropdown>
    </Menu>
  )
})
SelectProject.displayName = 'SelectProject'
