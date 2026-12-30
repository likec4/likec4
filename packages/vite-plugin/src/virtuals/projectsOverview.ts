import type { LayoutedProjectsView } from '@likec4/core/compute-view'
import type { ViewId } from '@likec4/core/types'
import type { VirtualModule } from './_shared'
import { _stage, _type } from '@likec4/core/types'
import JSON5 from 'json5'
import { logGenerating } from '../logger'
import { type ProjectsOverviewExports, buildProjectsOverviewExports } from './projectsOverviewExports'

const code = (view: LayoutedProjectsView, exports: ProjectsOverviewExports) => `
import { atom, useStore } from 'likec4/vite-plugin/internal'

export let $viewdata = atom(${JSON5.stringify(view)})
export let $exports = atom(${JSON5.stringify(exports)})

export function useLikeC4ProjectsOverview() {
  return useStore($viewdata)
}

export function useLikeC4ProjectsOverviewExports() {
  return useStore($exports)
}

if (import.meta.hot) {
  import.meta.hot.accept(md => {
    import.meta.hot.data.$update ??= (newdata) => {
      $viewdata.set(newdata)
    }
    import.meta.hot.data.$updateExports ??= (newdata) => {
      $exports.set(newdata)
    }
    const update = md.$viewdata?.get()
    // No nodes: a single project is left, reload to leave the workspace pages
    if (update?.nodes.length) {
      import.meta.hot.data.$update(update)
      import.meta.hot.data.$updateExports(md.$exports.get())
    } else {
      import.meta.hot.invalidate()
    }
  })
}
`

/**
 * Overview of a workspace with a single project: there is nothing to show,
 * but whoever reads it gets an empty list of projects, not `null`
 */
const emptyView: LayoutedProjectsView = {
  [_type]: 'projects',
  [_stage]: 'layouted',
  id: 'projects-view' as ViewId,
  title: null,
  description: null,
  nodes: [],
  edges: [],
  bounds: { x: 0, y: 0, width: 0, height: 0 },
}

/**
 * Does not accept hot updates, so Vite reloads the page when the workspace gets an overview
 */
const noOverview = () => `
import { atom, useStore } from 'likec4/vite-plugin/internal'

export let $viewdata = atom(${JSON5.stringify(emptyView)})
export let $exports = atom(${JSON5.stringify({ formats: [] } satisfies ProjectsOverviewExports)})

export function useLikeC4ProjectsOverview() {
  return useStore($viewdata)
}

export function useLikeC4ProjectsOverviewExports() {
  return useStore($exports)
}
`

export const projectsOverviewModule = {
  name: 'projects-overview',
  hmr: true,
  async load({ projects, likec4, projectsOverview }) {
    if (projects.length < 2) {
      return noOverview()
    }
    logGenerating('projects-overview')
    const [view, dot] = await Promise.all([
      likec4.projectsOverview(projectsOverview),
      likec4.projectsOverviewDot(projectsOverview),
    ])
    const exports = buildProjectsOverviewExports({ view, dot, projects: projects.map(({ config }) => config) })
    return {
      code: code(view, exports),
      moduleType: 'js',
    }
  },
} satisfies VirtualModule
