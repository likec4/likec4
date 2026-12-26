import type { ThemeColor, ViewId } from '@likec4/core/types'
import type { OmittedHTMLProps } from '@likec4/styles/types'
import type { RecentView } from '../recent'
import type { SavedTab } from '../tab.state'
import { viewTitle } from '@likec4/core/model'
import { defaultTheme } from '@likec4/core/styles'
import { ViewIcon } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { useStore } from '@likec4/vite-plugin/internal'
import { IconBook2, IconChevronRight, IconLayoutGrid, IconList, IconTopologyStar3 } from '@tabler/icons-react'
import { createLink, Link } from '@tanstack/react-router'
import { $projects } from 'likec4:projects'
import { $exports, $viewdata } from 'likec4:projects-overview'
import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { ColorSchemeToggle } from '../../../components/ColorSchemeToggle'
import { type ViewModeOption, ViewModeSwitch } from '../../../components/ui/Toolbar'
import { createWorkspaceCatalog } from '../../../components/workspace-overview/catalog'
import { ProjectsMap } from '../../../components/workspace-overview/map/ProjectsMap'
import { type DriftedViewLinkProps, ProjectDrifts } from '../../../components/workspace-overview/ProjectDrifts'
import { ProjectMonogram } from '../../../components/workspace-overview/ProjectMonogram'
import { useWorkspaceSearchActions } from '../../../components/workspace-search/store'
import { WorkspaceSearchProvider } from '../../../components/workspace-search/WorkspaceSearchProvider'
import { newTabId } from '../hooks'
import { RecentViewsStorage } from '../recent'
import { LikeC4Mark, RowButton, RowCaption, RowText } from '../ui'
import {
  type HomeFilter,
  type HomeProject,
  buildHomeFacets,
  buildHomeProjects,
  filterProjects,
  isFiltered,
  NoHomeFilter,
  projectTab,
  sectionsByArea,
} from './home-data'
import { ProjectDiffs } from './ProjectDiffs'
import { useOpenInShell, useSavedTabs } from './saved-tabs'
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
 * The tabs the shell saved: a project opens in its tab, if it has one
 */
const SavedTabsContext = createContext<ReadonlyArray<SavedTab>>([])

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

/**
 * Read after mount, as the saved tabs: the shell records the view it leaves
 */
function useRecentViews(): ReadonlyArray<RecentView> {
  const [views, setViews] = useState<ReadonlyArray<RecentView>>([])
  useEffect(() => {
    // the local storage is shared by every workspace served from this origin
    const projectIds = new Set<string>($projects.get().map(p => p.id))
    setViews(RecentViewsStorage.read().filter(v => projectIds.has(v.projectId)))
  }, [])
  return views
}

/**
 * Filters the projects as you type; Enter searches elements and views of all projects (as ⌘K)
 */
function ProjectSearch({ query, onQueryChange, shown, total }: {
  query: string
  onQueryChange: (query: string) => void
  shown: number
  total: number
}) {
  const { open } = useWorkspaceSearchActions()
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (true) {
      case e.key === 'Enter':
        e.preventDefault()
        open({ query })
        break
      case e.key === 'Escape' && query !== '':
        e.preventDefault()
        onQueryChange('')
        break
    }
  }
  return (
    <SearchBox>
      <styled.label htmlFor="workspace-home-search" srOnly>Search projects</styled.label>
      <SearchInput
        id="workspace-home-search"
        type="search"
        value={query}
        onChange={e => onQueryChange(e.currentTarget.value)}
        onKeyDown={onKeyDown}
        placeholder="Search projects"
        autoComplete="off"
        spellCheck={false}
      />
      <SearchHint>
        <span aria-live="polite">
          {query.trim() ? `${shown} of ${total} projects` : `${total} projects`}
        </span>
        <span>Enter searches elements and views</span>
        <styled.span flex="1" />
        <Kbd>⌘K</Kbd>
        <span>anywhere</span>
      </SearchHint>
    </SearchBox>
  )
}

/**
 * Chips of the `colorBy` values and of the areas, when the projects overview has them
 */
function Facets({ facets, filter, onChange }: {
  facets: ReturnType<typeof buildHomeFacets>
  filter: HomeFilter
  onChange: (filter: HomeFilter) => void
}) {
  if (!facets.colorBy && facets.areas.length === 0) {
    return null
  }
  const toggle = (list: ReadonlyArray<string>, value: string) =>
    list.includes(value) ? list.filter(v => v !== value) : [...list, value]
  return (
    <FacetsBar role="toolbar" aria-label="Filters">
      {facets.colorBy && (
        <FacetGroup role="group" aria-label={facets.colorBy.title}>
          <FacetLabel aria-hidden>{facets.colorBy.title}</FacetLabel>
          {facets.colorBy.entries.map(entry => (
            <Chip
              key={entry.value}
              type="button"
              aria-pressed={filter.colorValues.includes(entry.value)}
              onClick={() => onChange({ ...filter, colorValues: toggle(filter.colorValues, entry.value) })}
            >
              <Dot style={{ background: themeFill(entry.color) }} />
              {entry.value}
              <ChipCount>{entry.count}</ChipCount>
            </Chip>
          ))}
        </FacetGroup>
      )}
      {facets.areas.length > 0 && (
        <FacetGroup role="group" aria-label="Area">
          <FacetLabel aria-hidden>Area</FacetLabel>
          {facets.areas.map(area => (
            <Chip
              key={area.name}
              type="button"
              aria-pressed={filter.areas.includes(area.name)}
              onClick={() => onChange({ ...filter, areas: toggle(filter.areas, area.name) })}
            >
              {area.name}
              <ChipCount>{area.count}</ChipCount>
            </Chip>
          ))}
        </FacetGroup>
      )}
      {isFiltered(filter) && (
        <ClearButton type="button" onClick={() => onChange({ ...filter, colorValues: [], areas: [] })}>
          Clear filters
        </ClearButton>
      )}
    </FacetsBar>
  )
}

/**
 * Fill of a theme color, as the projects map paints the project
 */
function themeFill(color: ThemeColor): string {
  const colors: Record<string, { elements: { fill: string } }> = defaultTheme.colors
  return colors[color]?.elements.fill ?? 'var(--colors-text-dimmed)'
}

/**
 * Cards by area; an area folds
 */
function ProjectsGrid({ projects, areas }: {
  projects: ReadonlyArray<HomeProject>
  areas: ReadonlyArray<{ readonly name: string }>
}) {
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set())
  const sections = sectionsByArea(projects, areas)
  return sections.map(section => {
    const name = section.name
    const open = name === null || !folded.has(name)
    const toggle = (area: string) =>
      setFolded(prev => {
        const next = new Set(prev)
        if (!next.delete(area)) {
          next.add(area)
        }
        return next
      })
    return (
      <AreaSection key={name ?? ''} aria-label={name ?? 'Projects'}>
        {sections.length > 1 && (
          <AreaToggle type="button" aria-expanded={open} onClick={() => toggle(name ?? 'Other')}>
            <Chevron data-open={open}>
              <IconChevronRight size={12} stroke={1.75} aria-hidden />
            </Chevron>
            {name ?? 'Other'}
            <Count>{section.projects.length}</Count>
          </AreaToggle>
        )}
        {open && (
          <Grid>
            {section.projects.map(project => <ProjectCard key={project.id} project={project} />)}
          </Grid>
        )}
      </AreaSection>
    )
  })
}

/**
 * Link to a project in the docking shell: to its saved tab, if it has one, else to its index view in a new tab
 */
function ProjectLink({ project, variant, children }: {
  project: HomeProject
  /** The card link covers the card; a row of the list is the link */
  variant: 'card' | 'row'
  children: ReactNode
}) {
  const [newTab] = useState(newTabId)
  const tab = projectTab(useContext(SavedTabsContext), project.id)
  return (
    <AnchorLink
      to="/project/$projectId/next/$viewId/"
      params={{ projectId: project.id, viewId: tab?.viewId ?? ('index' as ViewId) }}
      search={{ tab: tab?.id ?? newTab }}
      title={project.title}
      {...variant === 'card' ? { 'data-stretched': '' } : { 'data-row': '' }}
    >
      {children}
    </AnchorLink>
  )
}

/** A drifted view opens in the docking shell, in a new tab */
function DriftedViewLink({ projectId, viewId, ...props }: DriftedViewLinkProps) {
  const [tab] = useState(newTabId)
  return <Link to="/project/$projectId/next/$viewId/" params={{ projectId, viewId }} search={{ tab }} {...props} />
}

function ProjectCard({ project }: { project: HomeProject }) {
  return (
    <Card>
      <CardTop>
        <ProjectMonogram project={project} size="lg" aria-hidden />
        <CardTitles>
          <ProjectLink project={project} variant="card">{project.title}</ProjectLink>
          <Folder>{project.path ?? project.id}</Folder>
        </CardTitles>
        {project.colorValue && <ColorValue value={project.colorValue.value} color={project.colorValue.color} />}
      </CardTop>
      <CardLine title={dependsOnText(project)}>{dependsOnText(project)}</CardLine>
      <CardStats>
        <Stat n={project.elements} one="element" many="elements" />
        <Stat n={project.views} one="view" many="views" />
        <Stat n={project.relationships} one="relationship" many="relationships" />
        {project.usedBy.length > 0 && <Stat n={project.usedBy.length} one="project uses it" many="projects use it" />}
      </CardStats>
      {project.views !== null && (
        <CardDrifts>
          <ProjectDrifts projectId={project.id} linkComponent={DriftedViewLink} />
          <ProjectDiffs projectId={project.id} />
        </CardDrifts>
      )}
    </Card>
  )
}

function dependsOnText(project: HomeProject): string {
  return project.dependsOn.length > 0
    ? `Depends on ${project.dependsOn.map(l => l.title).join(', ')}`
    : 'No dependencies'
}

function Stat({ n, one, many }: { n: number | null; one: string; many: string }) {
  if (n === null) {
    return null
  }
  return (
    <span>
      <b>{n}</b> {n === 1 ? one : many}
    </span>
  )
}

function ColorValue({ value, color }: { value: string; color: ThemeColor }) {
  return (
    <ColorValueBox>
      <Dot style={{ background: themeFill(color) }} />
      {value}
    </ColorValueBox>
  )
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

function ProjectsList({ projects }: { projects: ReadonlyArray<HomeProject> }) {
  // the column of the \`colorBy\` values, if any project has one
  const withValues = projects.some(p => p.colorValue !== null)
  return (
    <ListBox {...withValues && { 'data-values': '' }}>
      {projects.map(project => (
        <ProjectLink key={project.id} project={project} variant="row">
          <ProjectMonogram project={project} size="sm" aria-hidden />
          <ListTitle>{project.title}</ListTitle>
          <ListCell>{project.area ?? project.path ?? project.id}</ListCell>
          {withValues && (
            <ListCell>
              {project.colorValue && <ColorValue value={project.colorValue.value} color={project.colorValue.color} />}
            </ListCell>
          )}
          <ListCell data-num>
            {[
              project.elements !== null && plural(project.elements, 'element', 'elements'),
              project.views !== null && plural(project.views, 'view', 'views'),
              plural(project.dependsOn.length, 'dependency', 'dependencies'),
            ].filter(Boolean).join(' · ')}
          </ListCell>
        </ProjectLink>
      ))}
    </ListBox>
  )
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

const SearchBox = styled('div', {
  base: {
    layerStyle: 'surface.panel',
    borderRadius: '[16px]',
    paddingInline: '[18px]',
    paddingTop: '4',
    paddingBottom: '3',
    '&:has(input:focus-visible)': {
      outline: '[2px solid {colors.border.focus}]',
      outlineOffset: '[2px]',
    },
  },
})

const SearchInput = styled('input', {
  base: {
    width: 'full',
    border: 'none',
    outline: 'none',
    background: 'transparent',
    fontFamily: 'body',
    fontSize: '[17px]',
    lineHeight: '[1.4]',
    color: 'text.heading',
    '&::-webkit-search-cancel-button': { display: 'none' },
    _placeholder: { color: 'text.dimmed' },
  },
})

const SearchHint = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '2',
    marginTop: '4',
    textStyle: 'caption',
    fontVariantNumeric: 'tabular-nums',
    // the count and the Enter hint: a dot between them
    '& > span:nth-child(2)::before': { content: '"·"', marginInlineEnd: '2' },
  },
})

const Kbd = styled('kbd', {
  base: {
    fontFamily: 'mono',
    fontSize: '[11px]',
    paddingInline: '[5px]',
    borderRadius: '[4px]',
    border: 'subtle',
    color: 'text.dimmed',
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

const Count = styled('span', {
  base: {
    textStyle: 'caption',
    fontVariantNumeric: 'tabular-nums',
  },
})

const FacetsBar = styled('div', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '[6px 16px]',
    marginTop: '3.5',
  },
})

const FacetGroup = styled('div', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '1.5',
  },
})

const FacetLabel = styled('span', {
  base: {
    textStyle: 'caption',
    marginInlineEnd: '0.5',
  },
})

const Chip = styled('button', {
  base: {
    layerStyle: 'button.outline',
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    height: '[26px]',
    paddingInline: '2.5',
    borderRadius: '[999px]',
    textStyle: 'control',
    fontSize: 'xs',
    cursor: 'pointer',
  },
})

const ChipCount = styled('span', {
  base: {
    textStyle: 'count',
  },
})

const ClearButton = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    height: '[26px]',
    paddingInline: '2',
    borderRadius: 'sm',
    textStyle: 'control',
    fontSize: 'xs',
    color: 'accent.light.text',
    cursor: 'pointer',
  }),
})

const Dot = styled('span', {
  base: {
    flex: 'none',
    width: '[7px]',
    height: '[7px]',
    borderRadius: '[50%]',
  },
})

const AreaSection = styled('section', {
  base: {
    marginTop: '6',
  },
})

const AreaToggle = styled('button', {
  base: unstyledButton.raw({
    _hover: { backgroundColor: 'control.hover' },
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    height: '[28px]',
    paddingInline: '1.5',
    marginInline: '-1.5',
    marginBottom: '2.5',
    borderRadius: 'sm',
    fontSize: 'md',
    fontWeight: 'medium',
    color: 'text.heading',
    cursor: 'pointer',
  }),
})

const Chevron = styled('span', {
  base: {
    display: 'inline-flex',
    transition: '[transform 150ms ease-out]',
    '&[data-open=true]': { transform: 'rotate(90deg)' },
    _motionReduce: { transition: 'none' },
  },
})

const Grid = styled('div', {
  base: {
    display: 'grid',
    gridTemplateColumns: '[repeat(auto-fill, minmax(260px, 1fr))]',
    gap: '3.5',
  },
})

const Card = styled('article', {
  base: {
    layerStyle: 'surface.panel',
    boxShadow: 'none',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    minHeight: '[150px]',
    borderRadius: '[14px]',
    transition: '[border-color 150ms ease-out]',
    _hover: { borderColor: 'border.strong' },
    '&:has(a[data-stretched]:focus-visible)': {
      outline: '[2px solid {colors.border.focus}]',
      outlineOffset: '[2px]',
    },
  },
})

const CardTop = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '2.5',
    paddingInline: '4',
    paddingTop: '3.5',
  },
})

const CardTitles = styled('div', {
  base: {
    display: 'flex',
    flexDirection: 'column',
    flex: '1',
    minWidth: '0',
    '& > a': {
      truncate: true,
      fontSize: 'md',
      fontWeight: 'medium',
      color: 'text.heading',
      textDecoration: 'none',
      outline: 'none',
      // the whole card opens the project
      _after: { content: '""', position: 'absolute', inset: '0', borderRadius: '[inherit]' },
    },
  },
})

const Folder = styled('span', {
  base: {
    truncate: true,
    fontFamily: 'mono',
    fontSize: 'xs',
    color: 'text.dimmed',
  },
})

const ColorValueBox = styled('span', {
  base: {
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    textStyle: 'caption',
  },
})

const CardLine = styled('p', {
  base: {
    margin: '0',
    paddingInline: '4',
    paddingTop: '2.5',
    fontSize: 'sm',
    lineHeight: '[1.45]',
    lineClamp: '2',
  },
})

const CardStats = styled('div', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '[6px 12px]',
    marginTop: 'auto',
    paddingInline: '4',
    paddingTop: '3',
    paddingBottom: '3.5',
    textStyle: 'caption',
    fontVariantNumeric: 'tabular-nums',
    '& b': { fontWeight: 'medium', color: 'text' },
  },
})

/** Above the stretched link of the card: the badges open their own lists */
const CardDrifts = styled('div', {
  base: {
    position: 'relative',
    zIndex: '[1]',
    display: 'flex',
    flexWrap: 'wrap',
    // the badges stick out by 10px to the left
    gap: '[6px 18px]',
    paddingInline: '[26px]',
    paddingBottom: '3.5',
    marginTop: '-1.5',
    '&:empty': { display: 'none' },
  },
})

const ListBox = styled('div', {
  base: {
    layerStyle: 'surface.panel',
    boxShadow: 'none',
    marginTop: '5',
    borderRadius: '[14px]',
    overflow: 'hidden',
    '&[data-values] > a[data-row]': {
      gridTemplateColumns: '[28px minmax(0, 2fr) minmax(0, 1.2fr) minmax(0, 0.8fr) minmax(0, 2fr)]',
    },
    '& > a[data-row]': {
      display: 'grid',
      gridTemplateColumns: '[28px minmax(0, 2fr) minmax(0, 1.2fr) minmax(0, 2fr)]',
      alignItems: 'center',
      gap: '3.5',
      paddingInline: '3.5',
      paddingBlock: '2.5',
      textDecoration: 'none',
      color: 'text',
      borderBottom: 'subtle',
      _last: { borderBottom: 'none' },
      _hover: { backgroundColor: 'control.hover' },
      _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[-2px]' },
    },
  },
})

const ListTitle = styled('span', {
  base: {
    truncate: true,
    fontSize: 'md',
    fontWeight: 'medium',
    color: 'text.heading',
  },
})

const ListCell = styled('span', {
  base: {
    truncate: true,
    textStyle: 'caption',
    '&[data-num]': { fontVariantNumeric: 'tabular-nums' },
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

/**
 * `createLink` gets a component with plain `<a>` props, not a Panda styled one (slow typecheck)
 */
function PlainAnchor(props: Omit<ComponentProps<'a'>, OmittedHTMLProps>) {
  return <a {...props} />
}

const AnchorLink = createLink(PlainAnchor)
