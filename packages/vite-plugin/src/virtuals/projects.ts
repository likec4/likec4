// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { NonEmptyArray } from '@likec4/core'
import type { ProjectsGroup, ProjectsOverviewOptions } from '@likec4/core/compute-view'
import type { ProjectData } from '../internal'
import type { ProjectsData, VirtualModule } from './_shared'
import { groupProjectsByOverview } from '@likec4/core/compute-view'
import JSON5 from 'json5'
import { map } from 'remeda'
import { logGenerating, logger } from '../logger'
import { effectiveWebappExportFormats } from './export-formats'

const code = (projects: NonEmptyArray<ProjectData>, groups: ReadonlyArray<ProjectsGroup>) => `
import { hotAtom, keepOnHotUpdate, computed, useStore, deepEqual, shallowEqual } from 'likec4/vite-plugin/internal'

export let isSingleProject = ${projects.length === 1};
// The same array in all copies of the module
export let projects = keepOnHotUpdate(import.meta.hot, 'projects', () => []);
projects.splice(0, projects.length, ...${JSON5.stringify(projects)});

export let $projects = hotAtom(import.meta.hot, '$projects', [...projects], deepEqual)
export let $projectIds = keepOnHotUpdate(import.meta.hot, '$projectIds', () => {
  const $ids = computed($projects, projects => projects.map(p => p.id))
  $ids.eq = shallowEqual
  return $ids
})

export let $projectGroups = hotAtom(import.meta.hot, '$projectGroups', ${JSON5.stringify(groups)}, deepEqual)

export function useLikeC4Projects() {
  return useStore($projects)
}

export function useLikeC4ProjectIds() {
  return useStore($projectIds)
}

export function useLikeC4ProjectGroups() {
  return useStore($projectGroups)
}

if (import.meta.hot) {
  import.meta.hot.accept(md => {
    if (!md) {
      import.meta.hot.invalidate()
    }
  })
}
`

/**
 * Groups of the projects overview. The app loads this module on every page,
 * so a `groupBy` that throws leaves the projects ungrouped.
 */
function projectGroups(projects: ProjectsData, options: ProjectsOverviewOptions | undefined): ProjectsGroup[] {
  try {
    return groupProjectsByOverview(
      projects.map(p => ({ id: p.id, title: p.config.title ?? p.id, metadata: p.config.metadata })),
      options,
    )
  } catch (error) {
    logger.warn('Failed to group projects, check projectsOverview in the app config', { error })
    return []
  }
}

export const projectsModule = {
  name: 'projects',
  hmr: true,
  async load({ projects, projectsOverview }) {
    logGenerating('projects')
    return {
      code: code(
        map(projects, p => ({
          id: p.id,
          title: p.config.title ?? p.id,
          path: p.path,
          contactPerson: p.config.contactPerson,
          landingPage: p.config.landingPage,
          relationshipBrowserDefaultScope: p.config.webapp?.relationshipsBrowser?.defaultScope ?? 'view',
          exportFormats: effectiveWebappExportFormats(p.config),
        })),
        projectGroups(projects, projectsOverview),
      ),
      moduleType: 'js',
    }
  },
} satisfies VirtualModule
