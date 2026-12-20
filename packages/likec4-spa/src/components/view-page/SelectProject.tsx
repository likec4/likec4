import type { ProjectId, ViewId } from '@likec4/core/types'
import type { ReactElement, ReactNode } from 'react'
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

/**
 * What a project row does when picked: a link (the root of its `MenuItem`) or a click
 */
export type ProjectRowAction =
  | {
    /** Root of the row, as `MenuItem.renderRoot` takes it: a link that spreads the given props */
    renderRoot: (props: object) => ReactElement
  }
  | {
    onClick: () => void
  }

export type ProjectsMenuProps = {
  /**
   * The menu target: one element that takes a ref.
   * Mantine marks it with `aria-expanded` while the menu is open.
   */
  target: ReactElement
  /** What the row of a project does */
  projectRow: (projectId: ProjectId) => ProjectRowAction
  /** Items between the search and the list of projects */
  children?: ReactNode
}

/**
 * Searchable menu of the projects, the current one marked.
 * With one project there is nothing to pick: callers show the title without a menu.
 */
export function ProjectsMenu({ target, projectRow, children }: ProjectsMenuProps) {
  const projects = useLikeC4Projects()
  const currentProject = useCurrentProject()
  const [search, setSearch] = useState('')

  const found = filterProjects(projects, search)
  const highlight = projectSearchHighlights(search)

  return (
    <Menu
      width={'max-content'}
      trigger="click"
      position="bottom-start">
      <MenuTarget>{target}</MenuTarget>

      <MenuDropdown>
        <MenuSearch
          classNames={{ input: searchInputClass }}
          placeholder={`Search ${projects.length} projects (* wildcard)`}
          leftSection={<IconSearch className={searchIconClass} />}
          value={search}
          onChange={e => setSearch(e.currentTarget.value)}
        />
        {children}
        <MenuDivider />
        <ScrollArea.Autosize mah={'min(65vh, 560px)'} type="auto">
          {found.length === 0 && <div className={emptyClass}>No matching project</div>}
          {found.map(({ id, title, path }) => (
            <MenuItem
              key={id}
              className={menuRowClass}
              data-current={currentProject.id === id || undefined}
              {...projectRow(id)}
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
}

/**
 * Link to the overview of all projects, a row of {@link ProjectsMenu}
 */
export function ProjectsOverviewItem() {
  return (
    <MenuItem
      className={menuRowClass}
      renderRoot={(props) => <Link {...props as {}} to={'/projects/'} />}
    >
      Overview
    </MenuItem>
  )
}

const classicProjectRow = (projectId: ProjectId): ProjectRowAction => ({
  renderRoot: (props) => (
    <Link
      {...props as {}}
      to={'/project/$projectId/view/$viewId/'}
      params={{
        projectId,
        viewId: 'index' as ViewId,
      }}
    />
  ),
})

/**
 * Project picker of the view page header: a project opens on its index view.
 * Hidden when there is only one project.
 */
export const SelectProject = memo(() => {
  const projects = useLikeC4Projects()
  const currentProject = useCurrentProject()

  if (projects.length < 2) return null

  return (
    <ProjectsMenu
      target={
        <button type="button" className={targetClass}>
          <span className={targetLabelClass}>{currentProject.title ?? currentProject.id}</span>
          <IconChevronDown className={chevronClass} />
        </button>
      }
      projectRow={classicProjectRow}
    >
      <ProjectsOverviewItem />
    </ProjectsMenu>
  )
})
SelectProject.displayName = 'SelectProject'
