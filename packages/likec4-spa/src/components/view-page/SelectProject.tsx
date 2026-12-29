import type { ProjectId, ViewId } from '@likec4/core/types'
import type { ReactElement, ReactNode } from 'react'
import { projectSearchHighlights } from '@likec4/diagram'
import { css, cx } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import {
  type MenuItemProps,
  type PolymorphicComponentProps,
  Highlight,
  Menu,
  MenuDivider,
  MenuDropdown,
  MenuItem,
  MenuLabel,
  MenuSearch,
  MenuTarget,
  ScrollArea,
} from '@mantine/core'
import { IconChevronDown, IconSearch } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { type Project, useLikeC4ProjectGroups, useLikeC4Projects } from 'likec4:projects'
import { Activity, Fragment, memo, useState } from 'react'
import { useCurrentProject, useCurrentProjectId } from '../../hooks'
import { menuLabelClass, menuRowClass } from './menu-styles'
import { projectSections } from './project-sections'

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
const ProjectPath = styled('span', {
  base: {
    truncate: true,
  },
}, {
  defaultProps: {
    style: {
      maxWidth: 250,
    },
  },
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
  MenuItemProps &
  (
    | {
      component: 'a' | 'button'
      renderRoot: (props: Record<string, any>) => ReactElement
    }
    | {
      component?: never
      renderRoot: (props: object) => ReactElement
    }
  )
//   component?: React.ElementType
//   /** Root of the row, as `MenuItem.renderRoot` takes it: a link that spreads the given props */
//   renderRoot?: (props: Record<string, any>) => ReactElement
// }

export type ProjectsMenuProps = {
  /**
   * The menu target: one element that takes a ref.
   * Mantine marks it with `aria-expanded` while the menu is open.
   */
  target: ReactElement
  /** What the row of a project does */
  projectRow: (state: { project: Project; isCurrent: boolean; search: string }) => ProjectRowAction
  /** Shows the projects under the groups of the projects overview (`groupBy` of the app config) */
  grouped?: boolean
  /** Items between the search and the list of projects */
  children?: ReactNode
}

/**
 * Searchable menu of the projects, the current one marked.
 * With one project there is nothing to pick: callers show the title without a menu.
 */
export function ProjectsMenu({ target, projectRow, grouped = false, children }: ProjectsMenuProps) {
  const projects = useLikeC4Projects()
  const groups = useLikeC4ProjectGroups()
  const currentProjectId = useCurrentProjectId()
  const [search, setSearch] = useState('')

  const sections = projectSections(projects, grouped ? groups : [], search)
  const highlight = projectSearchHighlights(search)

  const isSearchEmpty = search !== '' && sections.length === 0

  return (
    <Menu
      width={'max-content'}
      trigger="click"
      position="bottom-start"
      keepMounted
      keepMountedMode="activity"
      classNames={{
        item: menuRowClass,
      }}
    >
      <MenuTarget>{target}</MenuTarget>

      <MenuDropdown>
        <MenuSearch
          classNames={{ input: searchInputClass }}
          placeholder={`Search ${projects.length} projects`}
          leftSection={<IconSearch className={searchIconClass} />}
          value={search}
          onChange={e => setSearch(e.currentTarget.value)}
        />
        <Activity mode={isSearchEmpty ? 'hidden' : 'visible'}>
          {children}
          <MenuDivider />
        </Activity>
        <ScrollArea.Autosize mah={'min(65vh, 560px)'} type="auto">
          {isSearchEmpty && <div className={emptyClass}>No matching project</div>}
          {sections.map(({ key, title: group, projects }, index) => (
            <Fragment key={key}>
              {index > 0 && <MenuDivider mt={'sm'} />}
              {group !== null && (
                <MenuLabel className={menuLabelClass}>
                  {group}
                </MenuLabel>
              )}
              {projects.map((project) => {
                const menuItemProps = projectRow({
                  project,
                  isCurrent: currentProjectId === project.id,
                  search,
                })
                return (
                  <MenuItem
                    key={project.id}
                    data-current={currentProjectId === project.id || undefined}
                    {...menuItemProps}
                    rightSection={!!project.path && (
                      <Highlight
                        component={ProjectPath}
                        highlight={highlight}>
                        {project.path}
                      </Highlight>
                    )}
                  >
                    <Highlight
                      component="span"
                      highlight={highlight}
                      inherit
                      className={cx(rowTitleClass, highlightClass)}>
                      {project.title ?? project.id}
                    </Highlight>
                  </MenuItem>
                )
              })}
            </Fragment>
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

const classicProjectRow: ProjectsMenuProps['projectRow'] = ({ project }) => ({
  renderRoot: (props) => (
    <Link
      {...props as {}}
      to={'/project/$projectId/view/$viewId/'}
      params={{
        projectId: project.id,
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
