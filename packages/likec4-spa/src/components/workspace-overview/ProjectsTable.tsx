import type { CatalogProject } from './catalog'
import { Highlight } from '@mantine/core'
import { Link, useNavigate } from '@tanstack/react-router'
import { DataTable, TableName } from '../ui/DataTable'
import { formatCount } from '../ui/Text'
import { ProjectMonogram } from './ProjectMonogram'

export function ProjectsTable({ projects, highlight = [] }: {
  projects: ReadonlyArray<CatalogProject>
  /**
   * Search terms to highlight in the title and id
   */
  highlight?: string[] | undefined
}) {
  const navigate = useNavigate()
  return (
    <DataTable>
      <thead>
        <tr>
          <th>Project</th>
          <th>Id</th>
          <th data-num>Elements</th>
          <th data-num>Relationships</th>
          <th data-num>Views</th>
          <th>Depends on</th>
          <th data-num>Used by</th>
        </tr>
      </thead>
      <tbody>
        {projects.map(project => (
          <tr
            key={project.id}
            onClick={() => {
              void navigate({ to: '/project/$projectId/', params: { projectId: project.id } })
            }}>
            <td>
              <Link
                to="/project/$projectId/"
                params={{ projectId: project.id }}
                title={project.title}
                onClick={e => e.stopPropagation()}>
                <TableName>
                  <ProjectMonogram project={project} size="sm" aria-hidden />
                  <Highlight component="span" highlight={highlight} inherit>{project.title}</Highlight>
                </TableName>
              </Link>
            </td>
            <td data-dimmed>
              <Highlight component="span" highlight={highlight} inherit>{project.id}</Highlight>
            </td>
            <td data-num>{formatCount(project.elements)}</td>
            <td data-num>{formatCount(project.relationships)}</td>
            <td data-num>{formatCount(project.views)}</td>
            <td data-dimmed>{project.dependsOn.map(l => l.title).join(', ') || '—'}</td>
            <td data-num>{project.usedBy.length}</td>
          </tr>
        ))}
      </tbody>
    </DataTable>
  )
}
