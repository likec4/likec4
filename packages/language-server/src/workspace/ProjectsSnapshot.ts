// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { ProjectId } from '@likec4/core/types'
import type { URI } from 'langium'
import { LikeC4ProjectConfigOps } from '@likec4/config'
import { unique } from 'remeda'
import { isLikeC4Builtin } from '../likec4lib'
import {
  type DocOrUri,
  type NormalizedUri,
  type PathMatcher,
  type ProjectHost,
  type ProjectSource,
  type ProjectSurroundings,
  defaultProjectSource,
  normalizeUri,
  Project,
  ProjectFolder,
  resolveIncludePaths,
} from './Project'

/**
 * The projects of a document
 */
export interface Membership {
  /**
   * The registered project the document is linked in, null if there is none
   */
  readonly owner: Project | null
  /**
   * The projects that include the document, empty if the document is excluded
   */
  readonly projects: ReadonlyArray<Project>
}

const NoMembership: Membership = { owner: null, projects: [] }

export interface ProjectsSnapshotParams {
  /**
   * What the projects are registered with, in the projects order
   */
  sources: ReadonlyArray<ProjectSource>
  workspaceFolder: URI
  /**
   * Whether the workspace folder is known already, the folder of the default project depends on it
   */
  workspaceReady: boolean
  workspaceExclude: PathMatcher | undefined
  /**
   * The project that takes the documents outside of all projects, instead of the default one
   */
  configuredDefault: ProjectId | undefined
  host: ProjectHost
  /**
   * The projects that did not change are taken from the previous snapshot
   */
  previous: ProjectsSnapshot | undefined
}

/**
 * All projects at a moment, immutable. Any change of the projects gives a new snapshot,
 * so the answers kept here never have to be cleared.
 */
export class ProjectsSnapshot {
  /**
   * Registered projects, in the projects order (deepest first)
   */
  readonly registered: ReadonlyArray<Project>
  /**
   * The project of the documents that no project has in its folder or include paths
   */
  readonly default: Project
  /**
   * The registered project that takes these documents instead, if configured
   */
  readonly configuredDefault: Project | undefined
  readonly workspaceReady: boolean

  readonly #defaultSource: ProjectSource
  readonly #byId = new Map<ProjectId, Project>()
  readonly #memberships = new Map<NormalizedUri, Membership>()

  constructor({
    sources,
    workspaceFolder,
    workspaceReady,
    workspaceExclude,
    configuredDefault,
    host,
    previous,
  }: ProjectsSnapshotParams) {
    this.workspaceReady = workspaceReady

    const create = (source: ProjectSource, around: ProjectSurroundings): Project => {
      const existing = previous?.get(source.id)
      return existing?.isUpToDate(source, around) ? existing : new Project(source, around, host)
    }

    // Folders and include paths of all projects
    const claimed = unique(sources.flatMap((source): ProjectFolder[] => {
      const includeConfig = LikeC4ProjectConfigOps.normalizeInclude(source.config.include)
      const includePaths = resolveIncludePaths(source.folderUri, includeConfig) ?? []
      return [source.folder, ...includePaths.map(includePath => includePath.folder)]
    }))
    const hasConfiguredDefault = !!configuredDefault && sources.some(source => source.id === configuredDefault)

    this.registered = sources.map(source =>
      create(source, {
        nested: sources.flatMap(other =>
          other !== source && other.folder.startsWith(source.folder) ? other.folder : []
        ),
        claimed: hasConfiguredDefault && source.id === configuredDefault ? claimed : undefined,
        workspaceExclude,
      })
    )
    this.configuredDefault = hasConfiguredDefault
      ? this.registered.find(project => project.id === configuredDefault)
      : undefined

    const defaultFolder = ProjectFolder(workspaceFolder)
    this.#defaultSource = previous && previous.#defaultSource.folder === defaultFolder
      ? previous.#defaultSource
      : defaultProjectSource(workspaceFolder)
    this.default = create(this.#defaultSource, {
      nested: [],
      claimed: hasConfiguredDefault ? undefined : claimed,
      workspaceExclude,
    })

    for (const project of this.registered) {
      this.#byId.set(project.id, project)
    }
    this.#byId.set(this.default.id, this.default)
  }

  get(id: ProjectId): Project | undefined {
    return this.#byId.get(id)
  }

  membership(document: DocOrUri): Membership {
    const uri = normalizeUri(document)
    let membership = this.#memberships.get(uri)
    if (!membership) {
      membership = this.#resolve(uri)
      this.#memberships.set(uri, membership)
    }
    return membership
  }

  #resolve(uri: NormalizedUri): Membership {
    if (isLikeC4Builtin(uri)) {
      return NoMembership
    }
    const projects = this.registered.filter(project => project.includes(uri))
    const configuredDefault = this.configuredDefault
    const idx = configuredDefault ? projects.indexOf(configuredDefault) : -1
    if (configuredDefault && idx > 0) {
      projects.splice(idx, 1)
      projects.unshift(configuredDefault)
    }
    if (this.default.includes(uri)) {
      projects.push(this.default)
    }
    // The project that has the document in its folder,
    const owner = this.registered.find(project => uri.startsWith(project.folder))
      // otherwise the first one that includes it through an include path
      ?? this.registered.find(project => project.isInScope(uri) && !project.excludes(uri))
      ?? null
    return { owner, projects }
  }
}
