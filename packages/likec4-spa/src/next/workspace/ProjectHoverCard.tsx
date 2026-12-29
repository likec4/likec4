import type { ProjectId, ViewId } from '@likec4/core/types'
import type { StyledComponentProps } from '@likec4/styles/types'
import type { MonogramProps, MonogramSize } from '../../components/ui/Monogram'
import type { HomeProject } from './home-data'
import { viewTitle } from '@likec4/core/model'
import { ViewIcon } from '@likec4/diagram'
import { css, cx } from '@likec4/styles/css'
import { Box, HStack, styled, Txt, VStack } from '@likec4/styles/jsx'
import { hstack, vstack } from '@likec4/styles/patterns'
import { button } from '@likec4/styles/recipes'
import {
  type HoverCardProps,
  Divider,
  HoverCard,
  HoverCardDropdown,
  HoverCardTarget,
} from '@mantine/core'
import { Link, useLinkProps } from '@tanstack/react-router'
import { linkOptions } from '@tanstack/react-router'
import { Children, createContext, use } from 'react'
import { first } from 'remeda'
import { ProjectMonogram } from '../../components/workspace-overview/ProjectMonogram'
import { useShellTabs } from '../state/ctx'
import { newTabId } from '../state/navigation'
import { RowLink } from '../ui/rows'
import { ViewLink } from '../ui/ViewLink'
import { ColorValue } from './ColorValue'
import { ProjectCard } from './ProjectsGrid'
import { useRecentViews } from './recent-views'
import { useWorkspaceProject } from './workspace-data'

const defaultHoverCardProps: HoverCardProps = {
  openDelay: 700,
  closeDelay: 300,
  keepMounted: false,
  transitionProps: {
    duration: 120,
    exitDelay: 30,
    exitDuration: 100,
  },
  clickOutsideCapture: true,
  interactive: true,
  classNames: {
    dropdown: vstack({
      layerStyle: 'surface.popover',
      gap: '3',
      paddingBlock: '4',
      paddingInline: '4',
    }),
  },
  styles: {
    dropdown: {
      maxWidth: 450,
      minWidth: 220,
      minHeight: 120,
      '--popover-padding': 'var(--spacing-4)',
    },
  },
}

/**
 * Cards by area; an area folds
 */
export function ProjectHoverCard({ projectId, target, children, ...props }: {
  projectId: ProjectId
  target: React.ReactNode
  children?: (project: HomeProject) => React.ReactNode
} & Omit<HoverCardProps, 'target' | 'children'>) {
  return (
    <HoverCard {...defaultHoverCardProps} {...props}>
      <HoverCardTarget>
        {target}
      </HoverCardTarget>
      <HoverCardDropdown>
        <ProjectHoverCardContent projectId={projectId} render={children} />
      </HoverCardDropdown>
    </HoverCard>
  )
}

const ProjectHoverCardCtx = createContext<HomeProject>({} as HomeProject)
const useProjectContext = () => use(ProjectHoverCardCtx)

function ProjectHoverCardContent({ projectId, render }: {
  projectId: ProjectId
  render?: undefined | ((project: HomeProject) => React.ReactNode)
}) {
  const project = useWorkspaceProject(projectId)
  if (render !== undefined) {
    return (
      <ProjectHoverCardCtx value={project}>
        {render(project)}
      </ProjectHoverCardCtx>
    )
  }
  return (
    <ProjectHoverCardCtx value={project}>
      <Top />
      <Stats />
      <OpenLinks />
      <RecentViews label={<Txt caption>Recently viewed</Txt>} />
    </ProjectHoverCardCtx>
  )
}

function Top({
  monogramSize = 'lg',
  ...props
}: StyledComponentProps<'div', {
  monogramSize?: MonogramSize
}>) {
  const project = useProjectContext()
  return (
    <HStack gap="2" alignItems={'flex-start'} {...props}>
      <ProjectMonogram size={monogramSize} aria-hidden project={project} />
      <VStack flex={'1'} gap={'0'}>
        <span>{project.title}</span>
        <Folder>{project.path ?? project.id}</Folder>
      </VStack>
      {project.colorValue && <ColorValue value={project.colorValue.value} color={project.colorValue.color} />}
    </HStack>
  )
}

const Folder = styled('span', {
  base: {
    truncate: true,
    fontFamily: 'mono',
    fontSize: 'xs',
    color: 'text.dimmed',
  },
})

function Stat(
  { n, one, many }: { n: number | null; one: string; many: string },
) {
  if (n === null) {
    return <span></span>
  }
  return (
    <span>
      <b>{n}</b> {n === 1 ? one : many}
    </span>
  )
}

const stats = css({
  flexWrap: 'nowrap',
  textStyle: 'caption',
  fontVariantNumeric: 'tabular-nums',
  '& span': {
    whiteSpace: 'nowrap',
  },
  '& b': { fontWeight: 'medium', color: 'text' },
})
function Stats({ className, ...props }: StyledComponentProps<'div'>) {
  const project = useProjectContext()
  return (
    <HStack gap={'2'} className={cx(stats, className)} {...props}>
      <Stat n={project.elements} one="element" many="elements" />
      <Stat n={project.views} one="view" many="views" />
      <Stat n={project.relationships} one="relationship" many="relationships" />
      {project.usedBy.length > 0 && (
        <Box borderLeft={'subtle'} paddingInlineStart={'2'}>
          <Stat n={project.usedBy.length} one="project uses it" many="projects use it" />
        </Box>
      )}
    </HStack>
  )
}

const RecentViewsStack = styled('div', {
  base: vstack.raw({
    gap: '1',
    flex: '1',
    minWidth: '0',
    _empty: {
      display: 'none',
    },
    '& [data-view-link]': {
      marginInline: '-2',
      paddingInline: '2',
    },
  }),
})

function RecentViews({ label, ...props }: Omit<
  StyledComponentProps<'div', {
    label?: React.ReactNode
  }>,
  'children'
>) {
  const { id: projectId } = useProjectContext()
  const projectTabs = useShellTabs(projectId)
  const recentViews = useRecentViews(projectId).slice(0, 5)
  if (recentViews.length === 0) {
    return null
  }
  const pickTab = (viewId: ViewId): (<S extends {}>(search: S) => S) | true => {
    const tab = projectTabs.find(t => t.viewId === viewId)
    if (tab) {
      return (search) => ({ ...search, tab: tab.id })
    }
    return true
  }

  return (
    <RecentViewsStack {...props}>
      {label}
      {recentViews.map((view) => (
        <RowLink
          // We know viewId is unique in project
          key={view.viewId}
          from="/project/$projectId/"
          to="./next/$viewId/"
          params={{ projectId, viewId: view.viewId }}
          title={view.title}
          data-view-link
          search={pickTab(view.viewId)}
        >
          <ViewIcon view={{ id: view.viewId, type: view.viewType }} colored size={14} />
          <span>{viewTitle(view.title)}</span>
        </RowLink>
      ))}
    </RecentViewsStack>
  )
}

function OpenLinks() {
  const { id: projectId } = useProjectContext()
  const projectTab = first(useShellTabs(projectId))?.id
  const linkProps = linkOptions({
    to: '/project/$projectId/next/$viewId/',
    params: { projectId, viewId: 'index' as ViewId },
  })

  return (
    <HStack gap={'2'}>
      <Link
        className={cx(
          button({
            variant: 'accent',
            size: 'sm',
          }),
          css({ fontSize: 'xs' }),
        )}
        {...linkProps}
        {...projectTab ? { search: (prev) => ({ ...prev, tab: projectTab }) } : {}}
      >
        Open Project
      </Link>
      <Link
        className={cx(
          button({
            variant: 'default',
            size: 'sm',
          }),
          css({ fontSize: 'xs' }),
        )}
        {...linkProps}
        search={(prev) => ({
          ...prev,
          tab: newTabId(),
        })}>
        Open in New tab
      </Link>
    </HStack>
  )
}

ProjectHoverCard.Top = Top
ProjectHoverCard.Stats = Stats
ProjectHoverCard.OpenLinks = OpenLinks
ProjectHoverCard.RecentViews = RecentViews
