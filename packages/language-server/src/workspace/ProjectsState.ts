// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { ProjectId } from '@likec4/core/types'
import { type URI, UriUtils } from 'langium'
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
  DocumentRef,
  normalizeUri,
  Project,
  ProjectFolder,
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

export interface ProjectsStateParams {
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
  host: ProjectHost
  /**
   * The projects that did not change are taken from the previous state
   */
  previous: ProjectsState | undefined
}

/**
 * All projects at a moment, immutable. Any change of the projects gives a new state,
 * so the answers kept here never have to be cleared.
 */
export class ProjectsState {
  /**
   * Registered projects, in the projects order (deepest first)
   */
  readonly registered: ReadonlyArray<Project>
  /**
   * The project of the documents that no project has in its folder or include paths
   */
  readonly default: Project
  readonly workspaceReady: boolean

  readonly #defaultSource: ProjectSource
  readonly #byId = new Map<ProjectId, Project>()
  readonly #memberships = new Map<NormalizedUri, Membership>()
  /**
   * The same answers by the document (or URI) object: the project of a document is asked
   * for every reference in it, and this spares making a string of the URI each time
   */
  readonly #membershipsOf = new WeakMap<object, Membership>()
  /**
   * What the names in the `dependencies` of a project stand for, by the id of the project.
   * A name that stands for no project is kept with null: it is declared, so it is not looked up elsewhere.
   */
  readonly #dependencies = new Map<ProjectId, ReadonlyMap<string, Project | null>>()

  constructor({
    sources,
    workspaceFolder,
    workspaceReady,
    workspaceExclude,
    host,
    previous,
  }: ProjectsStateParams) {
    this.workspaceReady = workspaceReady

    const create = (source: ProjectSource, around: ProjectSurroundings): Project => {
      const existing = previous?.get(source.id)
      return existing?.isUpToDate(source, around) ? existing : new Project(source, around, host)
    }

    this.registered = sources.map(source =>
      create(source, {
        nested: sources.flatMap(other =>
          other !== source && other.folder.startsWith(source.folder) ? other.folder : []
        ),
        workspaceExclude,
      })
    )

    const defaultFolder = ProjectFolder(workspaceFolder)
    this.#defaultSource = previous && previous.#defaultSource.folder === defaultFolder
      ? previous.#defaultSource
      : defaultProjectSource(workspaceFolder)
    this.default = create(this.#defaultSource, {
      nested: [],
      // Folders and include paths of all projects, the default project takes what is outside of them
      claimed: unique(this.registered.flatMap((project): ProjectFolder[] => [
        project.folder,
        ...(project.includePaths ?? []).map(includePath => includePath.folder),
      ])),
      workspaceExclude,
    })

    for (const project of this.registered) {
      this.#byId.set(project.id, project)
    }
    this.#byId.set(this.default.id, this.default)

    // Resolved here, once for a change of the projects, and not when a reference is linked
    for (const project of this.registered) {
      const declared = Object.entries(project.config.dependencies ?? {})
      if (declared.length === 0) {
        continue
      }
      const dependencies = new Map<string, Project | null>()
      for (const [name, path] of declared) {
        const folder = ProjectFolder(UriUtils.resolvePath(project.folderUri, path))
        // A project has nothing to import from itself: such an entry is ignored, as if it was not written
        if (folder !== project.folder) {
          dependencies.set(name, this.registered.find(other => other.folder === folder) ?? null)
        }
      }
      this.#dependencies.set(project.id, dependencies)
    }
  }

  /**
   * The names the project gave to its dependencies, without the ignored entries.
   */
  dependencyNames(project: Project): string[] {
    return [...this.#dependencies.get(project.id)?.keys() ?? []]
  }

  /**
   * The project that the name stands for in `import … from 'name'` of the given project:
   * - the project at the folder of the `dependencies` entry with this name,
   *   undefined if there is no project at that folder,
   * - without an entry, the project of the workspace with this id.
   */
  dependency(project: Project, name: string): Project | undefined {
    const declared = this.#dependencies.get(project.id)?.get(name)
    if (declared !== undefined) {
      return declared ?? undefined
    }
    return this.#byId.get(name as ProjectId)
  }

  get(id: ProjectId): Project | undefined {
    return this.#byId.get(id)
  }

  membership(document: DocOrUri): Membership {
    if (typeof document === 'string') {
      return this.#membership(normalizeUri(document))
    }
    let membership = this.#membershipsOf.get(document)
    if (!membership) {
      membership = this.#membership(normalizeUri(document))
      this.#membershipsOf.set(document, membership)
    }
    return membership
  }

  #membership(uri: NormalizedUri): Membership {
    let membership = this.#memberships.get(uri)
    if (!membership) {
      membership = this.#resolve(new DocumentRef(uri))
      this.#memberships.set(uri, membership)
    }
    return membership
  }

  #resolve(document: DocumentRef): Membership {
    const uri = document.uri
    if (isLikeC4Builtin(uri)) {
      return NoMembership
    }
    // Of the projects that have the document in their folder only the nested one may include it,
    // the others are asked when they may have it in an include path
    const inFolder = this.registered.find(project => uri.startsWith(project.folder))
    const projects = this.registered.filter(project =>
      (project === inFolder || !!project.includePaths) && project.includes(document)
    )
    if (this.default.includes(document)) {
      projects.push(this.default)
    }
    // The project that has the document in its folder,
    const owner = inFolder
      // otherwise the first one that includes it through an include path
      ?? this.registered.find(project =>
        !!project.includePaths && project.isInScope(document) && !project.excludes(document)
      )
      ?? null
    return this.#shared(owner, projects)
  }

  /**
   * Many documents have the same projects, and every path the file watcher sees is asked once:
   * the same answer is kept as one object
   */
  readonly #sharedMemberships = new Map<Project | null, Membership[]>()
  #shared(owner: Project | null, projects: ReadonlyArray<Project>): Membership {
    let sameOwner = this.#sharedMemberships.get(owner)
    if (!sameOwner) {
      sameOwner = []
      this.#sharedMemberships.set(owner, sameOwner)
    }
    let membership = sameOwner.find(known =>
      known.projects.length === projects.length && known.projects.every((project, i) => project === projects[i])
    )
    if (!membership) {
      membership = { owner, projects }
      sameOwner.push(membership)
    }
    return membership
  }
}
