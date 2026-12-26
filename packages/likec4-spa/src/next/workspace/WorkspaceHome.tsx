import type { ViewId } from '@likec4/core/types'
import type { RecentView } from '../state/recent'
import { viewTitle } from '@likec4/core/model'
import { ViewIcon } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useStore } from '@likec4/vite-plugin/internal'
import { IconBook2, IconLayoutGrid, IconList, IconTopologyStar3 } from '@tabler/icons-react'
import { $projects } from 'likec4:projects'
import { $exports, $viewdata } from 'likec4:projects-overview'
import { useContext, useMemo, useState } from 'react'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { type ViewModeOption, ViewModeSwitch } from '../../components/ui/Toolbar'
import { createWorkspaceCatalog } from '../../components/workspace-overview/catalog'
import { ProjectsMap } from '../../components/workspace-overview/map/ProjectsMap'
import { WorkspaceSearchProvider } from '../../components/workspace-search/WorkspaceSearchProvider'
import { LikeC4Mark } from '../ui/LikeC4Mark'
import { RowButton, RowCaption, RowText } from '../ui/rows'
import { Count } from './Count'
import { Facets } from './Facets'
import {
  type HomeFilter,
  type HomeProject,
  buildHomeFacets,
  buildHomeProjects,
  filterProjects,
  NoHomeFilter,
  projectTab,
} from './home-data'
import { ProjectSearch } from './ProjectSearch'
import { ProjectsGrid } from './ProjectsGrid'
import { ProjectsList } from './ProjectsList'
import { useRecentViews } from './recent-views'
import { SavedTabsContext, useOpenInShell, useSavedTabs } from './saved-tabs'
import { WorkspaceTabs } from './WorkspaceTabs'

export type WorkspaceHomeLayout = 'cards' | 'list' | 'map'

const LAYOUTS: ReadonlyArray<ViewModeOption<WorkspaceHomeLayout>> = [
  { value: 'cards', label: 'Cards', icon: <IconLayoutGrid size={14} aria-hidden /> },
  { value: 'list', label: 'List', icon: <IconList size={14} aria-hidden /> },
  { value: 'map', label: 'Map', icon: <IconTopologyStar3 size={14} aria-hidden /> },
]

const DOCS_URL = 'https://likec4.dev/'

const { $catalog } = createWorkspaceCatalog($projects, $viewdata)

/**
 * The workspace overview of the docking shell (see "Projects" in the "LikeC4 shell prototype" artifact):
 * the tabs the shell saved, the search, the views opened lately and the projects.
 * Projects and views open in the docking shell.
 */
export function WorkspaceHome({ layout, onLayoutChange }: {
  layout: WorkspaceHomeLayout
  onLayoutChange: (layout: WorkspaceHomeLayout) => void
}) {
  const savedTabs = useSavedTabs()
  return (
    <WorkspaceSearchProvider>
      <Page>
        <Header>
          <Brand>
            <LikeC4Mark />
            {/* narrow: the mark only, the name stays for assistive technology */}
            <styled.span smDown={{ srOnly: true }}>LikeC4</styled.span>
          </Brand>
          <WorkspaceTabs tabs={savedTabs} />
          <HeaderEnd>
            {/* narrow: no room for it, the system color scheme applies (as in the shell) */}
            <styled.div display="contents" smDown={{ display: 'none' }}>
              <ColorSchemeToggle />
            </styled.div>
          </HeaderEnd>
        </Header>
        <Scroll>
          <SavedTabsContext.Provider value={savedTabs}>
            <HomeContent layout={layout} onLayoutChange={onLayoutChange} />
          </SavedTabsContext.Provider>
        </Scroll>
      </Page>
    </WorkspaceSearchProvider>
  )
}

function HomeContent({ layout, onLayoutChange }: {
  layout: WorkspaceHomeLayout
  onLayoutChange: (layout: WorkspaceHomeLayout) => void
}) {
  const savedTabs = useContext(SavedTabsContext)
  const catalog = useStore($catalog)
  const overview = useStore($viewdata)
  const projects = useMemo(() => buildHomeProjects(overview, catalog.projects), [overview, catalog])
  const facets = useMemo(() => buildHomeFacets(overview, projects), [overview, projects])
  const [filter, setFilter] = useState<HomeFilter>(NoHomeFilter)
  const shown = useMemo(() => filterProjects(projects, filter), [projects, filter])
  const recents = useRecentViews()
  const openInShell = useOpenInShell()

  // A recent view opens in the saved tab that shows it, if there is one
  const openRecent = (view: RecentView) => {
    const tab = savedTabs.find(t => t.projectId === view.projectId && t.viewId === view.viewId)
    openInShell({ projectId: view.projectId, viewId: view.viewId, tabId: tab?.id })
  }
  const latest = recents[0]

  return (
    <>
      <SearchSection aria-label="Search the workspace">
        <ProjectSearch
          query={filter.query}
          onQueryChange={query => setFilter(f => ({ ...f, query }))}
          shown={shown.length}
          total={projects.length}
        />
        <QuickActions>
          {latest && (
            <QuickButton type="button" onClick={() => openRecent(latest)}>
              <ViewIcon view={{ id: latest.viewId, _type: latest.viewType }} colored size={16} />
              <span>Continue: {viewTitle(latest.title)}</span>
              <QuickMeta>{projectTitle(latest.projectId)}</QuickMeta>
            </QuickButton>
          )}
          <QuickAnchor href={DOCS_URL} target="_blank" rel="noopener noreferrer">
            <IconBook2 size={16} stroke={1.5} aria-hidden />
            <span>Documentation</span>
          </QuickAnchor>
        </QuickActions>
      </SearchSection>

      <Body>
        {/* the map takes the whole width */}
        {layout !== 'map' && (
          <Recents aria-labelledby="workspace-recents">
            <SideTitle id="workspace-recents">Recently opened</SideTitle>
            {recents.length === 0
              ? <RowCaption>Views you open in the new layout show up here.</RowCaption>
              : recents.map(view => (
                <RowButton key={`${view.projectId}/${view.viewId}`} onClick={() => openRecent(view)}>
                  <ViewIcon view={{ id: view.viewId, _type: view.viewType }} colored size={16} />
                  <RowText>
                    <span>{viewTitle(view.title)}</span>
                    <RowCaption>{projectTitle(view.projectId)}</RowCaption>
                  </RowText>
                </RowButton>
              ))}
          </Recents>
        )}

        <Main>
          <ProjectsHeader>
            <ProjectsTitle>Projects</ProjectsTitle>
            <Count>
              {layout === 'map' || shown.length === projects.length
                ? projects.length
                : `${shown.length} of ${projects.length}`}
            </Count>
            <styled.span flex="1" />
            <ViewModeSwitch modes={LAYOUTS} value={layout} onChange={onLayoutChange} />
          </ProjectsHeader>

          {layout !== 'map' && <Facets facets={facets} filter={filter} onChange={setFilter} />}

          {layout === 'map'
            ? (
              <OverviewMap
                onOpen={projectId => {
                  const tab = projectTab(savedTabs, projectId)
                  openInShell(
                    tab ? { projectId, viewId: tab.viewId, tabId: tab.id } : { projectId, viewId: 'index' as ViewId },
                  )
                }}
              />
            )
            : shown.length === 0
            ? <Empty>No projects match the search or filters.</Empty>
            : layout === 'list'
            ? <ProjectsList projects={shown} />
            : <ProjectsGrid projects={shown} areas={facets.areas} />}
        </Main>
      </Body>
    </>
  )
}

/**
 * Title of a project, its id if it is gone
 */
function projectTitle(projectId: string): string {
  const project = $projects.get().find(p => p.id === projectId)
  return project?.title ?? projectId
}

function OverviewMap({ onOpen }: { onOpen: (projectId: HomeProject['id']) => void }) {
  const view = useStore($viewdata)
  const exports = useStore($exports)
  return (
    <MapBox>
      <ProjectsMap view={view} exports={exports} onNavigateToProject={onOpen} />
    </MapBox>
  )
}

// ---- styles ----

const Page = styled('div', {
  base: {
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'surface.canvas',
    color: 'text',
    fontFamily: 'body',
  },
})

/** Brand, tabs in the middle of the window, tools: as the top bar of the shell */
const Header = styled('header', {
  base: {
    flex: 'none',
    display: 'grid',
    // tabs centered while they fit; when they do not, they shrink and scroll, and never run under the sides
    gridTemplateColumns: '[minmax(max-content, 1fr) minmax(0, auto) minmax(max-content, 1fr)]',
    alignItems: 'center',
    gap: '2',
    paddingInline: '2',
    paddingBlock: '2',
  },
})

const Brand = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '1',
    paddingInline: '2',
    textStyle: 'control',
    fontWeight: 'medium',
    color: 'text.heading',
  },
})

const HeaderEnd = styled('div', {
  base: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '1',
  },
})

const Scroll = styled('div', {
  base: {
    flex: '1',
    minHeight: '0',
    overflowY: 'auto',
  },
})

const SearchSection = styled('section', {
  base: {
    maxWidth: '[860px]',
    marginInline: 'auto',
    paddingInline: '6',
    paddingTop: { base: '8', md: '[72px]' },
  },
})

const QuickActions = styled('div', {
  base: {
    display: 'flex',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: '2.5',
    marginTop: '5',
  },
})

const quickBase = {
  layerStyle: 'button.outline',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2',
  height: '[40px]',
  paddingInline: '4',
  borderRadius: '[10px]',
  textStyle: 'control',
  fontWeight: 'medium',
  textDecoration: 'none',
  cursor: 'pointer',
  maxWidth: 'full',
  '& > span': { truncate: true },
  '& > svg': { flex: 'none' },
} as const

const QuickButton = styled('button', { base: quickBase })

const QuickAnchor = styled('a', { base: quickBase })

const QuickMeta = styled('span', {
  base: {
    fontWeight: 'normal',
    color: 'text.dimmed',
  },
})

const Body = styled('div', {
  base: {
    display: 'flex',
    flexDirection: { base: 'column', md: 'row' },
    gap: '10',
    maxWidth: '[1440px]',
    marginInline: 'auto',
    paddingInline: { base: '6', md: '8' },
    paddingTop: { base: '10', md: '16' },
    paddingBottom: '10',
  },
})

const Recents = styled('aside', {
  base: {
    width: '[240px]',
    flex: 'none',
    // narrow: it would push the projects down, and "Continue" above still opens the latest view
    display: { base: 'none', md: 'flex' },
    flexDirection: 'column',
    gap: '0.5',
    // rows line up their text with the title, their fill sticks out
    '& > button': { marginInline: '-2', width: '[calc(100% + 16px)]' },
  },
})

const SideTitle = styled('h2', {
  base: {
    margin: '0',
    height: '[36px]',
    display: 'flex',
    alignItems: 'center',
    fontSize: 'lg',
    fontWeight: 'medium',
    color: 'text.heading',
  },
})

const Main = styled('main', {
  base: {
    flex: '1',
    minWidth: '0',
  },
})

const ProjectsHeader = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '2',
    minHeight: '[36px]',
  },
})

const ProjectsTitle = styled('h2', {
  base: {
    margin: '0',
    textStyle: 'sectionTitle',
    marginInlineEnd: '1',
  },
})

const MapBox = styled('div', {
  base: {
    position: 'relative',
    marginTop: '4',
    height: '[min(640px, calc(100vh - 160px))]',
    minHeight: '[420px]',
    borderRadius: '[14px]',
    border: 'subtle',
    overflow: 'hidden',
  },
})

const Empty = styled('p', {
  base: {
    marginTop: '8',
    textStyle: 'body',
    color: 'text.dimmed',
  },
})
