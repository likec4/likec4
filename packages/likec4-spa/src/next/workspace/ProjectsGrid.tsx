import type { StyledComponentProps } from '@likec4/styles/types'
import { ViewIcon } from '@likec4/diagram'
import { HStack, styled, Txt, VStack } from '@likec4/styles/jsx'
import { unstyledButton, vstack } from '@likec4/styles/patterns'
import { IconChevronRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { type DriftedViewLinkProps, ProjectDrifts } from '../../components/workspace-overview/ProjectDrifts'
import { ProjectMonogram } from '../../components/workspace-overview/ProjectMonogram'
import { newTabId } from '../state/navigation'
import { ViewLink } from '../ui/ViewLink'
import { ColorValue } from './ColorValue'
import { Count } from './Count'
import { type HomeProject, sectionsByArea } from './home-data'
import { ProjectDiffs } from './ProjectDiffs'
import { ProjectLink } from './ProjectLink'
import { useRecentViews } from './recent-views'

/**
 * Cards by area; an area folds
 */
export function ProjectsGrid({ projects, areas }: {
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

/** A drifted view opens in the docking shell, in a new tab */
function DriftedViewLink({ projectId, viewId, ...props }: DriftedViewLinkProps) {
  const [tab] = useState(newTabId)
  return <Link to="/project/$projectId/next/$viewId/" params={{ projectId, viewId }} search={{ tab }} {...props} />
}

export function ProjectCard({ project }: { project: HomeProject }) {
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
    zIndex: '1',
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
