import type { HomeProject } from './home-data'
import { styled } from '@likec4/styles/jsx'
import { ProjectMonogram } from '../../components/workspace-overview/ProjectMonogram'
import { ColorValue } from './ColorValue'
import { ProjectLink } from './ProjectLink'

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

export function ProjectsList({ projects }: { projects: ReadonlyArray<HomeProject> }) {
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
      color: 'text.heading',
      borderBottom: 'subtle',
      _last: { borderBottom: 'none' },
      _hover: { backgroundColor: 'control.hover', color: 'control.text.hover' },
      _focusVisible: { outline: '[2px solid {colors.border.focus}]', outlineOffset: '[-2px]' },
    },
  },
})

const ListTitle = styled('span', {
  base: {
    truncate: true,
    fontSize: 'md',
    fontWeight: 'medium',
    // of the row: bright on hover
    color: 'inherit',
  },
})

const ListCell = styled('span', {
  base: {
    truncate: true,
    textStyle: 'caption',
    '&[data-num]': { fontVariantNumeric: 'tabular-nums' },
  },
})
