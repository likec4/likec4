import type { ProjectsGroup } from '@likec4/core/compute-view'
import type { Project } from 'likec4:projects'
import { filterProjects } from '@likec4/diagram'

type ListedProject = Pick<Project, 'id' | 'title' | 'path'>

export interface ProjectSection<P> {
  readonly key: string
  /** `null` when no project is in a group */
  readonly title: string | null
  readonly projects: ReadonlyArray<P>
}

/**
 * Projects of the menu that match the query, by group. The query matches the title of the group too.
 * Projects without a group come last, under "Other".
 */
export function projectSections<P extends ListedProject>(
  projects: ReadonlyArray<P>,
  groups: ReadonlyArray<ProjectsGroup>,
  query: string,
): ProjectSection<P>[] {
  const groupOf = new Map(groups.flatMap(({ title, projects }) => projects.map(id => [id, title] as const)))
  const matching = new Set(
    filterProjects(
      projects.map(({ id, title, path }) => ({ id, title, path: [path, groupOf.get(id)].filter(Boolean).join('\n') })),
      query,
    ).map(p => p.id),
  )

  // Stable key generation to avoid key conflicts when groups have the same name
  const keys = new Set()
  const key = (title: string) => {
    let result = title.replaceAll(/\s+/g, '_').toLowerCase()
    while (keys.has(result)) {
      result = `${result}_`
    }
    keys.add(result)
    return result
  }

  const found = projects.filter(p => matching.has(p.id))
  const sections: ProjectSection<P>[] = groups.map(({ title }) => ({
    key: key(title),
    title,
    projects: found.filter(p => groupOf.get(p.id) === title),
  }))
  sections.push({
    key: key('Other'),
    title: groupOf.size > 0 ? 'Other' : null,
    projects: found.filter(p => !groupOf.has(p.id)),
  })
  return sections.filter(s => s.projects.length > 0)
}
