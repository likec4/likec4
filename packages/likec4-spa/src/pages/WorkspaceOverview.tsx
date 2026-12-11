import type { ReactNode } from 'react'
import { LikeC4ProjectsOverview, projectSearchHighlights, useChangeLikeC4Project } from '@likec4/diagram'
import { useStore } from '@likec4/vite-plugin/internal'
import { IconLayoutGrid, IconList, IconTopologyStar3 } from '@tabler/icons-react'
import { isDevelopment } from 'likec4:app-config'
import { $projects } from 'likec4:projects'
import { $viewdata } from 'likec4:projects-overview'
import { openProjectInEditor } from 'likec4:rpc'
import { ColorSchemeToggle } from '../components/ColorSchemeToggle'
import { Metric, MetricsRow } from '../components/ui/Metric'
import {
  Page,
  PageCanvas,
  PageHeader,
  PageHeading,
  PageLogo,
  PageScroll,
  PageSection,
  PageTitle,
  Toolbar,
  ToolbarSpacer,
} from '../components/ui/Page'
import { EmptyNote } from '../components/ui/Text'
import { type SortOption, type ViewModeOption, SortMenu, ViewModeSwitch } from '../components/ui/Toolbar'
import { type CatalogSort, createWorkspaceCatalog } from '../components/workspace-overview/catalog'
import { ProjectsCards } from '../components/workspace-overview/ProjectsCards'
import { ProjectsFilter } from '../components/workspace-overview/ProjectsFilter'
import { ProjectsTable } from '../components/workspace-overview/ProjectsTable'
import { WorkspaceSearchTrigger } from '../components/workspace-search/SearchTrigger'
import { WorkspaceSearchProvider } from '../components/workspace-search/WorkspaceSearchProvider'

export type WorkspaceOverviewMode = 'cards' | 'table' | 'map'

const SORT_OPTIONS: ReadonlyArray<SortOption<CatalogSort>> = [
  { value: 'name', label: 'Name' },
  { value: 'elements', label: 'Elements' },
  { value: 'usedBy', label: 'Most depended on' },
]

const MODES: ReadonlyArray<ViewModeOption<WorkspaceOverviewMode>> = [
  { value: 'cards', label: 'Cards', icon: <IconLayoutGrid size={14} aria-hidden /> },
  { value: 'table', label: 'Table', icon: <IconList size={14} aria-hidden /> },
  { value: 'map', label: 'Map', icon: <IconTopologyStar3 size={14} aria-hidden /> },
]

// project config opens in the editor only from the dev server
const onOpenSource = openProjectInEditor ?? undefined

const {
  $totals,
  $sort,
  $query,
  $visible,
  setSort,
  setQuery,
} = createWorkspaceCatalog($projects, $viewdata)

export function WorkspaceOverviewPage({ view, onViewChange }: {
  view: WorkspaceOverviewMode
  onViewChange: (view: WorkspaceOverviewMode) => void
}) {
  const totals = useStore($totals)
  const visible = useStore($visible)
  const query = useStore($query)
  const isMap = view === 'map'
  const highlight = projectSearchHighlights(query)

  const top = (
    <>
      <PageHeader>
        <PageHeading>
          <PageLogo />
          <PageTitle>Projects</PageTitle>
        </PageHeading>
        <MetricsRow>
          <Metric label="Projects" value={totals.projects} size="lg" />
          <Metric label="Elements" value={totals.elements} size="lg" />
          <Metric label="Views" value={totals.views} size="lg" />
        </MetricsRow>
      </PageHeader>

      <Toolbar role="toolbar" aria-label="Projects">
        {!isMap && <ProjectsFilter value={query} onChange={setQuery} total={totals.projects} />}
        <WorkspaceSearchTrigger />
        {!isMap && <WorkspaceSortMenu />}
        <ToolbarSpacer />
        <ViewModeSwitch modes={MODES} value={view} onChange={onViewChange} />
        <ColorSchemeToggle />
      </Toolbar>
    </>
  )

  let page: ReactNode
  switch (true) {
    case isMap:
      page = (
        <>
          {top}
          <PageCanvas>
            <ProjectsOverviewMap />
          </PageCanvas>
        </>
      )
      break
    default:
      page = (
        <PageScroll>
          {top}
          <PageSection as="main">
            {visible.length === 0
              ? <EmptyNote>No project matches “{query.trim()}”</EmptyNote>
              : view === 'table'
              ? <ProjectsTable projects={visible} highlight={highlight} />
              : <ProjectsCards projects={visible} onOpenSource={onOpenSource} highlight={highlight} />}
          </PageSection>
        </PageScroll>
      )
  }

  return (
    <WorkspaceSearchProvider>
      <Page>{page}</Page>
    </WorkspaceSearchProvider>
  )
}

function WorkspaceSortMenu() {
  const sort = useStore($sort)
  return <SortMenu options={SORT_OPTIONS} value={sort} onChange={setSort} label="Sort projects by" />
}

function ProjectsOverviewMap() {
  const changeProject = useChangeLikeC4Project()
  const projectsOverview = useStore($viewdata)
  return (
    <LikeC4ProjectsOverview
      view={projectsOverview}
      onNavigateToProject={changeProject}
      hideNavigationPanel
    />
  )
}
