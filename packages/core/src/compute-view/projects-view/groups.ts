import type { ProjectsOverviewOptions, ProjectsOverviewProject } from './_types'
import { asLevel, compareTopLevel, projectsOverviewValue } from './compute'

/**
 * Projects with the same value of `groupBy`
 */
export interface ProjectsGroup {
  readonly title: string
  /** Ids of the projects, in the order they were given */
  readonly projects: ReadonlyArray<string>
}

/**
 * Projects by the first level of `groupBy`, in the order of the frames of the overview.
 * Projects without a value are in no group. Projects hidden by `exclude` are grouped too:
 * the option hides them from the overview, not from the workspace.
 */
export function groupProjectsByOverview(
  projects: ReadonlyArray<ProjectsOverviewProject>,
  options: Pick<ProjectsOverviewOptions, 'groupBy' | 'order'> | undefined,
): ProjectsGroup[] {
  if (options?.groupBy === undefined) {
    return []
  }
  const { by } = asLevel(options.groupBy)
  const groups = new Map<string, string[]>()
  for (const project of projects) {
    const title = projectsOverviewValue(project, by)
    if (title === null) {
      continue
    }
    const ids = groups.get(title)
    if (ids) {
      ids.push(project.id)
    } else {
      groups.set(title, [project.id])
    }
  }
  const compare = compareTopLevel(options.order)
  return [...groups]
    .sort(([a], [b]) => compare(a, b))
    .map(([title, projects]) => ({ title, projects }))
}
