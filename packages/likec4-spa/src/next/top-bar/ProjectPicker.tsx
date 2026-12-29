import { styled, Txt } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { HoverCardGroup, MenuItem } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { isSingleProject } from 'likec4:projects'
import { menuRowClass } from '../../components/view-page/menu-styles'
import { ProjectsMenu } from '../../components/view-page/SelectProject'
import { useCurrentProject } from '../../hooks'
import { LikeC4Mark } from '../ui/LikeC4Mark'
import { ProjectHoverCard } from '../workspace/ProjectHoverCard'
import { ProjectTabLink } from '../workspace/ProjectTabLink'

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
    // narrow: the mark (and the chevron) only, the title stays for assistive technology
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

/**
 * Title of the project of the active tab. With other projects it opens the projects menu:
 * a project opens in its own tab, or in the active one if it has none (see `ProjectTabLink`).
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
        // links, to open a project in another window too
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
              target={<ProjectTabLink projectId={project.id} {...props} />}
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
