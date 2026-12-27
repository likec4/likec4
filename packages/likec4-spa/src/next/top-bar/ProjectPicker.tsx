import type { ViewId } from '@likec4/core/types'
import { type UnstyledButtonProps, styled, Txt, UnstyledButton } from '@likec4/styles/jsx'
import { MenuItem } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { isSingleProject } from 'likec4:projects'
import { menuRowClass } from '../../components/view-page/menu-styles'
import { ProjectsMenu } from '../../components/view-page/SelectProject'
import { useCurrentProject } from '../../hooks'
import { selectTabSnapshot, useTabSelector } from '../state/ctx'
import { LikeC4Mark } from '../ui/LikeC4Mark'

/** Project title of the top bar: opens the projects menu */
function ProjectButton(props: UnstyledButtonProps) {
  return (
    <UnstyledButton
      type="button"
      layerStyle="button.default"
      textStyle="control"
      fontWeight="medium"
      display="inline-flex"
      alignItems="center"
      gap="1"
      minWidth="0"
      maxWidth="[240px]"
      height="[28px]"
      paddingInline="2"
      borderRadius="sm"
      // narrow: the mark (and the chevron) only, the title stays for assistive technology
      css={{ '& > span': { truncate: true, mdDown: { srOnly: true } } }}
      {...props}
    />
  )
}

/** Project title of the top bar when there is no other project to pick */
const ProjectTitle = styled('span', {
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1',
    minWidth: '0',
    maxWidth: '[240px]',
    paddingInline: '2',
    textStyle: 'control',
    fontWeight: 'medium',
    '& > span': { truncate: true, mdDown: { srOnly: true } },
  },
})

const selectTabId = selectTabSnapshot(s => s.context.id)

/**
 * Title of the project of the active tab. With other projects it opens the projects menu:
 * a project opens on its index view in the active tab.
 */
export function ProjectPicker() {
  const project = useCurrentProject()
  const tabId = useTabSelector(selectTabId)
  const title = project.title ?? project.id

  if (isSingleProject) {
    return (
      <ProjectTitle>
        <LikeC4Mark />
        <span>{title}</span>
      </ProjectTitle>
    )
  }

  return (
    <ProjectsMenu
      grouped
      target={
        <ProjectButton title={title}>
          <LikeC4Mark />
          <span>{title}</span>
          <IconChevronDown size={14} stroke={1.5} />
        </ProjectButton>
      }
      // links, to open a project in another window too; here in the active tab, as `useNavigateToTab`
      projectRow={id => ({
        renderRoot: props => (
          <Link
            {...props as {}}
            to="/project/$projectId/next/$viewId/"
            params={{ projectId: id, viewId: 'index' as ViewId }}
            search={prev => ({ ...prev, tab: tabId, dynamic: undefined })}
            activeOptions={{
              exact: false,
              includeSearch: false,
            }}
            viewTransition={false}
            resetScroll={false}
          />
        ),
      })}
    >
      <MenuItem
        className={menuRowClass}
        renderRoot={(props) => <Link {...props as {}} to={'/next/'} viewTransition />}
        rightSection={<Txt caption>all projects</Txt>}
      >
        Workspace
      </MenuItem>
      <MenuItem
        className={menuRowClass}
        renderRoot={props => (
          <Link
            {...props as {}}
            from="/project/$projectId/next/$viewId"
            to="/project/$projectId/view/$viewId/"
            search
            reloadDocument
          />
        )}
      >
        Open this view in the classic page
      </MenuItem>
    </ProjectsMenu>
  )
}
