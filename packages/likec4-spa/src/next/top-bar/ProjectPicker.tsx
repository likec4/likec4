import type { ProjectId, ViewId } from '@likec4/core/types'
import {
  Box,
  styled,
  Txt,
} from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import type {} from '@likec4/vite-plugin/internal'
import type { HomeProject } from '../workspace/home-data'
import { HoverCardGroup, MenuItem } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import { Link, linkOptions, useLinkProps } from '@tanstack/react-router'
import { isSingleProject } from 'likec4:projects'
import { menuRowClass } from '../../components/view-page/menu-styles'
import { ProjectsMenu } from '../../components/view-page/SelectProject'
import { useCurrentProject } from '../../hooks'
import { newTabId } from '../state/navigation'
import { RecipeButton } from '../ui/buttons'
import { LikeC4Mark } from '../ui/LikeC4Mark'
import { ProjectHoverCard } from '../workspace/ProjectHoverCard'

/** Project title of the top bar when there is no other project to pick */
const ProjectTitle = styled('span', {
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1',
    minWidth: '0',
    paddingInline: '2',
    textStyle: 'control',
    fontWeight: 'medium',
    '& > span': { truncate: true, mdDown: { srOnly: true } },
  },
}, {
  defaultProps: {
    style: {
      maxWidth: 240,
    },
  },
})

const ProjectButton = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    textStyle: 'control',
    fontWeight: 'medium',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1',
    minWidth: '0',
    height: 'control.xs',
    paddingInline: '2',
    borderRadius: 'sm',
    '& > span': { truncate: true, mdDown: { srOnly: true } },
  }),
}, {
  defaultProps: {
    type: 'button',
    style: {
      maxWidth: 240,
    },
  },
})

function projectLinkOpts(projectId: ProjectId, tab?: string) {
  return linkOptions({
    to: '/project/$projectId/next/$viewId/',
    params: { projectId, viewId: 'index' as ViewId },
    search: {
      diff: undefined,
      focusOnElement: undefined,
      tab,
      dynamic: undefined,
    },
    activeOptions: {
      exact: false,
      includeSearch: false,
    },
    viewTransition: false,
    resetScroll: false,
  })
}

/**
 * Title of the project of the active tab. With other projects it opens the projects menu:
 * a project opens on its index view in the active tab.
 */
export function ProjectPicker() {
  const project = useCurrentProject()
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
    <HoverCardGroup openDelay={700} closeDelay={300}>
      <ProjectsMenu
        grouped
        target={
          <ProjectButton title={title}>
            <LikeC4Mark />
            <span>{title}</span>
            <IconChevronDown size={14} stroke={1.5} />
          </ProjectButton>
        }
        projectRow={({ project, search }) => ({
          renderRoot: props => (
            <ProjectHoverCard
              projectId={project.id}
              disabled={!!search}
              offset={{
                alignmentAxis: -20,
                mainAxis: 10,
              }}
              position="right-start"
              target={
                <Link
                  {...projectLinkOpts(project.id)}
                  search={(prev) => ({
                    ...prev,
                    diff: undefined,
                    dynamic: undefined,
                  })}
                  {...props}
                />
              }
              // children={projectHoverCardBody}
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
    </HoverCardGroup>
  )
}

function projectHoverCardBody(project: HomeProject) {
  return (
    <>
      <ProjectHoverCard.Top />
      <ProjectHoverCard.Stats />
      <Box>
        <OpenInNewTabLink projectId={project.id} />
      </Box>
      <ProjectHoverCard.RecentViews label={<Txt caption>Recently viewed</Txt>} />
    </>
  )
}

function OpenInNewTabLink({ projectId }: { projectId: ProjectId }) {
  const props = useLinkProps({
    to: '/project/$projectId/next/$viewId/',
    params: { projectId, viewId: 'index' as ViewId },
    search: (prev) => ({
      ...prev,
      diff: undefined,
      dynamic: undefined,
      tab: newTabId(),
    }),
  })
  return (
    <RecipeButton
      as="a"
      {...props as {}}
      variant="accent"
      fontSize={'xs'}
      size={'sm'}>
      Open in New tab
    </RecipeButton>
  )
}
