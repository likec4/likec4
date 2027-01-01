import type { LayoutedProjectsView } from '@likec4/core/compute-view'
import type { ViewId } from '@likec4/core/types'
import type { VirtualModule } from './_shared'
import { _stage, _type } from '@likec4/core/types'
import JSON5 from 'json5'
import { logGenerating } from '../logger'
import { type ProjectsOverviewExports, buildProjectsOverviewExports } from './projectsOverviewExports'

const code = (view: LayoutedProjectsView, exports: ProjectsOverviewExports) => `
import { hotAtom, useStore } from 'likec4/vite-plugin/internal'

export let $viewdata = hotAtom(import.meta.hot, '$viewdata', ${JSON5.stringify(view)})
export let $exports = hotAtom(import.meta.hot, '$exports', ${JSON5.stringify(exports)})

export function useLikeC4ProjectsOverview() {
  return useStore($viewdata)
}

export function useLikeC4ProjectsOverviewExports() {
  return useStore($exports)
}

if (import.meta.hot) {
  import.meta.hot.accept(md => {
    if (!md) {
      import.meta.hot.invalidate()
      return
    }
    // No nodes: a single project is left, reload to leave the workspace pages.
    // Not \`invalidate\`: Vite ignores it, as the new module does not accept updates
    if (md.$viewdata.value.nodes.length === 0) {
      location.reload()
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
  usesModels: true,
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
