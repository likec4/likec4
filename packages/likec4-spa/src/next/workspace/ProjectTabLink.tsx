import type { ProjectId, ViewId } from '@likec4/core/types'
import type { ComponentProps } from 'react'
import { Link } from '@tanstack/react-router'
import { inTab, useProjectTabs } from './project-tabs'

/**
 * Link to a project inside the docking shell: opens its own tab, on the view shown there;
 * the index view in the current tab, if the project has none.
 * From the workspace overview, where the shell does not run, see `ProjectLink`.
 */
export function ProjectTabLink({ projectId, ...props }: { projectId: ProjectId } & ComponentProps<'a'>) {
  const { projectTab } = useProjectTabs(projectId)
  return (
    <Link
      {...props as {}}
      to="/project/$projectId/next/$viewId/"
      params={{ projectId, viewId: projectTab?.viewId ?? ('index' as ViewId) }}
      search={inTab(projectTab)}
      viewTransition={false}
      // The shell is no scrolling page: nothing to reset
      resetScroll={false}
    />
  )
}
