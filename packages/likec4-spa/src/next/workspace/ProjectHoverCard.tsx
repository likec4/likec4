import type { ProjectId, ViewId } from '@likec4/core/types'
import type { StyledComponentProps } from '@likec4/styles/types'
import type { MonogramSize } from '../../components/ui/Monogram'
import type { HomeProject } from './home-data'
import { viewTitle } from '@likec4/core/model'
import { ViewIcon } from '@likec4/diagram'
import { css, cx } from '@likec4/styles/css'
import { Box, HStack, styled, Txt, VStack } from '@likec4/styles/jsx'
import { vstack } from '@likec4/styles/patterns'
import { button } from '@likec4/styles/recipes'
import {
  type HoverCardProps,
  HoverCard,
  HoverCardDropdown,
  HoverCardTarget,
} from '@mantine/core'
import { Link } from '@tanstack/react-router'
import { createContext, use, useState } from 'react'
import { type FallbackProps, ErrorBoundary } from 'react-error-boundary'
import { isError } from 'remeda'
import { ProjectMonogram } from '../../components/workspace-overview/ProjectMonogram'
import { newTabId } from '../state/navigation'
import { RowLink } from '../ui/rows'
import { ColorValue } from './ColorValue'
import { inTab, useProjectTabs } from './project-tabs'
import { ProjectTabLink } from './ProjectTabLink'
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
 * Card of a project, shown when its target is hovered: the size of the project, links to open it and its recent views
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
        <ErrorBoundary FallbackComponent={ErrorMessage}>
          <ProjectHoverCardContent projectId={projectId} render={children} />
        </ErrorBoundary>
      </HoverCardDropdown>
    </HoverCard>
  )
}

/** Shown in place of the card's content; React logs the error itself, with its stack */
function ErrorMessage({ error }: FallbackProps) {
  return (
    <VStack role="alert" gap="1">
      <span>Unable to show the project</span>
      <Txt caption color="status.danger.light.text" overflowWrap="anywhere">
        {isError(error) ? error.message : String(error)}
      </Txt>
    </VStack>
  )
}

const ProjectHoverCardCtx = createContext<HomeProject>({} as HomeProject)
const useProjectHoverCardCtx = () => use(ProjectHoverCardCtx)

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
  const project = useProjectHoverCardCtx()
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
  const project = useProjectHoverCardCtx()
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
  const { id: projectId } = useProjectHoverCardCtx()
  const { tabs, projectTab } = useProjectTabs(projectId)
  const recentViews = useRecentViews(projectId).slice(0, 5)
  if (recentViews.length === 0) {
    return null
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
          // in the tab that shows the view, else in the tab of the project, else in the current one
          search={inTab(tabs.find(t => t.viewId === view.viewId) ?? projectTab)}
        >
          <ViewIcon view={{ id: view.viewId, type: view.viewType }} colored size={14} />
          <span>{viewTitle(view.title)}</span>
        </RowLink>
      ))}
    </RecentViewsStack>
  )
}

function OpenLinks() {
  const { id: projectId } = useProjectHoverCardCtx()
  const [newTab] = useState(newTabId)

  return (
    <HStack gap={'2'}>
      <ProjectTabLink projectId={projectId} className={linkButton('accent')}>
        Open Project
      </ProjectTabLink>
      <Link
        className={linkButton('default')}
        to="/project/$projectId/next/$viewId/"
        params={{ projectId, viewId: 'index' as ViewId }}
        search={inTab(newTab)}
      >
        Open in New tab
      </Link>
    </HStack>
  )
}

const linkButton = (variant: 'accent' | 'default') =>
  cx(
    button({ variant, size: 'sm' }),
    css({ fontSize: 'xs' }),
  )

ProjectHoverCard.Top = Top
ProjectHoverCard.Stats = Stats
ProjectHoverCard.OpenLinks = OpenLinks
ProjectHoverCard.RecentViews = RecentViews
