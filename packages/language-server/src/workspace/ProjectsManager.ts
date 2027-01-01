// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { NonEmptyReadonlyArray } from '@likec4/core'
import type { ProjectId } from '@likec4/core/types'
import type { LikeC4LangiumDocument } from '../ast'
import type { LikeC4Services, LikeC4SharedServices } from '../module'
import {
  type IncludeConfig,
  type LikeC4ProjectConfig,
  type LikeC4ProjectConfigInput,
  isLikeC4Config,
  LikeC4ProjectConfigOps,
} from '@likec4/config'
import {
  compareNaturalHierarchically,
  delay,
  invariant,
  nonNullable,
  onNextTick,
} from '@likec4/core/utils'
import { loggable, wrapError } from '@likec4/log'
import {
  type Cancellation,
  type LangiumDocument,
  Disposable,
  isOperationCancelled,
  OperationCancelled,
  URI,
  UriUtils,
} from 'langium'
import PQueue from 'p-queue'
import { isAbsolute } from 'pathe'
import picomatch from 'picomatch'
import {
  filter,
  hasAtLeast,
  isEmptyish,
  isTruthy,
  map,
  pipe,
  prop,
  sort,
} from 'remeda'
import { joinURL, withoutTrailingSlash } from 'ufo'
import { FileChangeType } from 'vscode-languageserver-protocol'
import { isLikeC4Builtin, projectManifestText, projectManifestUri } from '../likec4lib'
import { logger as mainLogger } from '../logger'
import { AutoDispose } from '../utils'
import {
  type DocOrUri,
  type PathMatcher,
  type ProjectElements,
  type ProjectHost,
  type ProjectSource,
  computeProjectHash,
  DefaultExclude,
  DefaultProjectId,
  isLangiumDocument,
  normalizeUri,
  normalizeWindowsDrivePath,
  Project,
  ProjectFolder,
  uriPathForMatcher,
} from './Project'
import { ProjectsState } from './ProjectsState'

const logger = mainLogger.getChild('projects')

/**
 * Compare function to ensure consistent order
 */
const compare = compareNaturalHierarchically('/', true)
const compareUri = (a: URI, b: URI) => compare(withoutTrailingSlash(a.path), withoutTrailingSlash(b.path))

/**
 * Sort projects by folder, the nested ones before the projects around them (deepest first).
 * This ensures that the most specific project is found first for a document.
 */
function inProjectsOrder(sources: ReadonlyArray<ProjectSource>): ReadonlyArray<ProjectSource> {
  if (sources.length <= 1) {
    return sources
  }
  return sort(sources, (a, b) => compareUri(a.folderUri, b.folderUri))
}

type WithFolder = { folder: ProjectFolder }

function overlaps(a: WithFolder, b: WithFolder): boolean {
  return a.folder === b.folder || a.folder.startsWith(b.folder) || b.folder.startsWith(a.folder)
}

function hasAmbiguousIncludePathOverlap(includePath: WithFolder, otherIncludePath: WithFolder): boolean {
  return overlaps(includePath, otherIncludePath) && includePath.folder !== otherIncludePath.folder
}

function isExcludedByDefault(uri: DocOrUri): boolean {
  return DefaultExclude.matches(uriPathForMatcher(uri))
}

type RegisterProjectOptions =
  & {
    config: LikeC4ProjectConfig | LikeC4ProjectConfigInput
  }
  & (
    | { configUri: URI | string }
    | { folderUri: URI | string }
  )

/**
 * Parses the given options and returns an object with the following properties:
 * - configUri: the URI of the project configuration file
 * - folder: the project folder (with trailing slash)
 * - folderUri: the URI of the project folder
 *
 * If the options object contains a 'configUri' property, then it will be used to construct the project folder and URI.
 * Otherwise, the 'folderUri' property will be used to construct the project configuration file URI (with default file name 'likec4.config.json').
 */
function parseRegisterOptions(
  options: RegisterProjectOptions,
): {
  configUri: URI
  folder: ProjectFolder
  folderUri: URI
} {
  if ('configUri' in options) {
    invariant(!isEmptyish(options.configUri), 'configUri is emptyish')
    const configUri = URI.isUri(options.configUri) ? options.configUri : URI.parse(normalizeUri(options.configUri))
    const folder = ProjectFolder(UriUtils.dirname(configUri))
    const folderUri = URI.parse(folder)
    return { configUri, folder, folderUri }
  }
  invariant(!isEmptyish(options.folderUri), 'folderUri is emptyish')
  const folder = ProjectFolder(options.folderUri)
  const folderUri = URI.parse(folder)
  // default config file name
  const configUri = UriUtils.joinPath(folderUri, 'likec4.config.json')
  return { configUri, folder, folderUri }
}

/**
 * Knows all projects of the workspace: registers and reloads them, and answers
 * which project a document belongs to. What a project includes is answered by the {@link Project} itself.
 */
export class ProjectsManager extends AutoDispose implements ProjectHost {
  /**
   * The global project ID used for all documents
   * that are not part of a specific project.
   */
  static readonly DefaultProjectId = DefaultProjectId

  #updateListeners = [] as Array<() => void>

  /**
   * Workspace-level exclude matcher from VS Code settings (likec4.exclude).
   */
  #workspaceExclude: PathMatcher | undefined = undefined

  /**
   * What the projects are registered with, in the projects order.
   */
  #sources = [] as ReadonlyArray<ProjectSource>

  /**
   * The projects built from {@link #sources}, replaced on every change
   */
  #current: ProjectsState | undefined = undefined

  constructor(protected services: LikeC4SharedServices) {
    super(services)
    this.onDispose(
      Disposable.create(async () => {
        this.cancelScheduledReloads()
        if (this.#reloadQueue.pending) {
          await this.#reloadQueue.onIdle()
        }
        this.#sources = []
        this.#current = undefined
        this.#updateListeners.length = 0
      }),
    )
    onNextTick(() => {
      this.onDispose(
        services.lsp.DocumentUpdateHandler.onWatchedFilesChangeBy(
          // Process like-c4 config files and deleted folders with projects (or their include paths)
          ({ uri, type }) => isLikeC4Config(uri) || (type === FileChangeType.Deleted && this.hasProjectsInside(uri)),
          (changes) => {
            // Ignore file changes during initialization or reload
            if (this.isInitiatingOrReloading) {
              return
            }
            for (const change of changes) {
              if (change.type === FileChangeType.Deleted) {
                this.cancelScheduledReloads()
                void this.reloadProjects()
                return
              }
              this.scheduleReloadProject(change.uri)
            }
            return
          },
        ),
      )
    })
    logger.trace`created`
  }

  /**
   * The current projects
   */
  get #state(): ProjectsState {
    const current = this.#current
    // Built again once the workspace folder is known: the default project is in it
    if (!current || (!current.workspaceReady && this.services.workspace.WorkspaceManager.isReady)) {
      return this.#rebuild()
    }
    return current
  }

  /**
   * Builds the projects from {@link #sources}.
   * The projects that did not change are taken from the previous state.
   */
  #rebuild(): ProjectsState {
    const workspaceReady = this.services.workspace.WorkspaceManager.isReady
    return this.#current = new ProjectsState({
      sources: this.#sources,
      workspaceFolder: workspaceReady ? this.getWorkspaceFolder() : URI.file('/'),
      workspaceReady,
      workspaceExclude: this.#workspaceExclude,
      host: this,
      previous: this.#current,
    })
  }

  /**
   * Checks if a document is excluded by workspace-level patterns.
   * These patterns come from VS Code settings and take precedence over project-level excludes.
   */
  public isExcludedByWorkspace(uri: DocOrUri): boolean {
    if (!this.#workspaceExclude) {
      return false
    }
    return this.#workspaceExclude(uriPathForMatcher(uri))
  }

  /**
   * Updates the workspace-level exclude patterns from VS Code settings.
   * Called during initial server startup; dynamic changes restart the server.
   */
  public setWorkspaceExcludePatterns(patterns: string[] | undefined): void {
    const before = this.#workspaceExclude
    try {
      if (!Array.isArray(patterns)) {
        this.#workspaceExclude = undefined
        return
      }
      const normalizedPatterns = pipe(
        patterns,
        filter(isTruthy),
        map(p => {
          p = normalizeWindowsDrivePath(p)
          if (!isAbsolute(p) && !p.startsWith('**')) {
            p = joinURL('**', p)
          }
          return p
        }),
      )
      if (!hasAtLeast(normalizedPatterns, 1)) {
        this.#workspaceExclude = undefined
        return
      }
      logger.debug`set workspace exclude patterns: ${normalizedPatterns}`
      this.#workspaceExclude = picomatch(normalizedPatterns, { dot: true })
    } catch (e) {
      logger.warn('Failed to set workspace exclude patterns', { error: e })
      this.#workspaceExclude = undefined
    } finally {
      if (before !== this.#workspaceExclude) {
        // every project is created again with the new patterns
        this.#current = undefined
      }
    }
  }

  /**
   * Returns:
   *  - the default project ID if there are no projects.
   *  - the ID of the only project
   *  - undefined if there are multiple projects.
   */
  get defaultProjectId(): ProjectId | undefined {
    const { registered } = this.#state
    if (hasAtLeast(registered, 1)) {
      if (registered.length > 1) {
        return undefined
      }
      return registered[0].id
    }
    return ProjectsManager.DefaultProjectId
  }

  get default(): Project {
    return this.getProject(this.defaultProjectId ?? ProjectsManager.DefaultProjectId)
  }

  /**
   * Ids of all projects, the default project is last.
   */
  get all(): NonEmptyReadonlyArray<ProjectId> {
    const ids = map(this.#state.registered, prop('id'))
    return hasAtLeast(ids, 1) ? [...ids, DefaultProjectId] : [DefaultProjectId]
  }

  /**
   * All projects, in the order of {@link all}.
   */
  get projects(): NonEmptyReadonlyArray<Project> {
    const ids = this.all
    return map(ids, id => this.getProject(id))
  }

  getProject(arg: ProjectId | LangiumDocument): Project {
    const id = typeof arg === 'string' ? arg : this.ownerProjectId(arg)
    return nonNullable(this.#state.get(id), () => `Project ${id} not found`)
  }

  /**
   * Validates and ensures the project ID.
   * If no project ID is specified, returns default project ID
   * If there are multiple projects and default project is not set, throws an error
   */
  ensureProjectId(projectId?: ProjectId | undefined): ProjectId {
    if (projectId === ProjectsManager.DefaultProjectId) {
      return this.defaultProjectId ?? ProjectsManager.DefaultProjectId
    }
    const { registered } = this.#state
    if (projectId) {
      invariant(registered.some(p => projectId === p.id), `Project ID ${projectId} is not registered`)
      return projectId
    }
    return nonNullable(
      this.defaultProjectId,
      () => `Specify exact project, known: [${map(registered, prop('id')).join(', ')}]`,
    )
  }
  /**
   * Validates and ensures the project.
   * If projectId is not specified, returns default project
   *
   * If there are multiple projects and default project is not set, throws an error
   *
   * @see ensureProjectId - to validate project ID only
   */
  ensureProject(projectId?: ProjectId | undefined): Project {
    projectId = this.ensureProjectId(projectId)
    return this.getProject(projectId)
  }

  hasMultipleProjects(): boolean {
    return this.#state.registered.length > 1
  }

  /**
   * The project the document is linked in, exactly one for a document:
   * - the project that has the document in its folder (the nested one, if there are several),
   * - otherwise the first project that includes it through an include path,
   * - otherwise the default project.
   *
   * The owner is not always a project that includes the document: a document excluded by its project
   * is still owned by it.
   */
  ownerOf(document: DocOrUri): Project {
    const state = this.#state
    return state.membership(document).owner ?? state.default
  }

  /**
   * All projects that include the given document:
   * the owner and the projects that have it in their include paths.
   * Returns an empty array if the document is excluded.
   *
   * The result is kept until projects change, do not mutate it.
   */
  projectsOf(document: DocOrUri): ReadonlyArray<Project> {
    return this.#state.membership(document).projects
  }

  /**
   * Determines which project the given document belongs to, see {@link ownerOf}.
   * If the document does not belong to any project, returns the default project ID.
   */
  ownerProjectId(document: LangiumDocument | URI | string): ProjectId {
    return this.ownerOf(document).id
  }

  /**
   * Returns all projects that include the given document, see {@link projectsOf}.
   */
  projectsForDocument(document: LangiumDocument | URI | string): ReadonlyArray<Project> {
    return this.projectsOf(document)
  }

  /**
   * Checks if given document (or URI) must be excluded from processing: no project includes it.
   */
  isExcluded(document: DocOrUri): boolean
  /**
   * Checks if given document (or URI) matches the exclude patterns of the project.
   */
  isExcluded(projectId: ProjectId, document: DocOrUri): boolean
  isExcluded(...args: [DocOrUri] | [ProjectId, DocOrUri]): boolean {
    const doc = args.length === 1 ? args[0] : args[1]
    // Exclude built-in documents - they are processed by the language server
    if (isLangiumDocument(doc) && isLikeC4Builtin(doc)) {
      return true
    }
    if (args.length === 1) {
      return this.projectsOf(doc).length === 0
    }
    return this.getProject(args[0]).excludes(doc)
  }

  /**
   * The project with the given id, as the documents are asked for it.
   * Differs from {@link getProject} when nothing is registered: then every id is the default project,
   * so the documents that import from an unknown project are still looked up somewhere.
   */
  projectOfId(projectId: ProjectId): Project {
    const state = this.#state
    return hasAtLeast(state.registered, 1) ? this.getProject(projectId) : state.default
  }

  /**
   * Checks if the specified document is included by the project, see {@link Project.includes}
   */
  isIncluded(project: ProjectId | Project, document: LangiumDocument | URI | string): boolean {
    if (isLikeC4Builtin(document)) {
      return false
    }
    if (typeof project === 'string') {
      project = this.projectOfId(project)
    }
    const state = this.#state
    // A replaced project answers itself, for the projects as they were
    return state.get(project.id) === project
      ? state.membership(document).projects.includes(project)
      : project.includes(document)
  }

  /**
   * Registers likec4 project by config file.
   */
  async registerConfigFile(configUri: URI, cancelToken?: Cancellation.CancellationToken): Promise<Project> {
    if (this.isExcludedByWorkspace(configUri)) {
      throw new Error(
        `Skipping project config, path ${configUri.fsPath} is excluded by editor settings`,
      )
    }
    if (isExcludedByDefault(configUri)) {
      throw new Error(
        `Failed to register project config, path ${configUri.fsPath} is excluded by default: ${
          DefaultExclude.patterns.map(p => `"${p}"`).join(', ')
        }`,
      )
    }
    try {
      const config = await this.services.workspace.FileSystemProvider.loadProjectConfig(configUri)
      return await this.registerProject({ config, configUri }, cancelToken)
    } catch (error) {
      if (!isOperationCancelled(error)) {
        throw wrapError(error, `Failed to register project config ${configUri.fsPath}:\n`)
      }
      return Promise.reject(error)
    }
  }
  /**
   * Registers (or reloads) likec4 project by config file or config object.
   * If there is some project registered at same folder, it is replaced.
   */
  async registerProject(
    opts: RegisterProjectOptions,
    cancelToken?: Cancellation.CancellationToken,
  ): Promise<Project> {
    const config = LikeC4ProjectConfigOps.validate(opts.config)
    const {
      configUri,
      folder,
      folderUri,
    } = parseRegisterOptions(opts)

    // find project by folder, config file can be renamed
    const existing = this.#state.registered.find(p => p.folder === folder)
    const id = this.projectIdFor(config, existing)
    if (existing?.id === id) {
      // Check if project has structural changes
      const newHash = computeProjectHash({
        id,
        config,
        includeConfig: LikeC4ProjectConfigOps.normalizeInclude(config.include),
        configUri,
        folder,
      })
      if (existing.hash === newHash) {
        logger.trace`project ${id} has no structural changes, skipping reload`
        // Still replaced, to avoid stale config: the hash does not cover all of it
        return this.#replace(existing, { id, config, configUri, folderUri, folder })
      }
    }
    if (existing) {
      this.warnIfConfigOverride(existing, configUri)
    }

    const project = this.#replace(existing, { id, config, configUri, folderUri, folder })
    this.warnIfIncludePathsOverlap(project)
    this.reportDependenciesOnItself(project)

    if (this.isInitiatingOrReloading) {
      // Rebuild projects will notify listeners
      return project
    }

    this.notifyListeners()

    // Projects around a nested project change their documents too, so they are rebuilt as well
    const affected = this.#state.registered
      .filter(p => p.id === project.id || project.folder.startsWith(p.folder))
      .map(p => p.id)
    await this.rebuildProjects(affected, cancelToken).catch(error => {
      if (isOperationCancelled(error)) {
        return Promise.reject(error)
      }
      logger.warn('Failed to rebuild projects {projects} after config change', {
        projects: affected,
        error,
      })
      // ignore error, we logged it
      return Promise.resolve()
    })
    return project
  }

  /**
   * Registers the source instead of the project at the same folder (or as a new project),
   * and returns the project created for it.
   */
  #replace(existing: Project | undefined, source: ProjectSource): Project {
    const sources = existing
      ? this.#sources.map(s => s.id === existing.id ? source : s)
      : [...this.#sources, source]
    this.#sources = inProjectsOrder(sources)
    return nonNullable(this.#rebuild().get(source.id), `Project ${source.id} not found`)
  }

  /**
   * Returns true if the manager is currently initializing or reloading projects.
   * This is used to prevent duplicate reload operations.
   */
  protected get isInitiatingOrReloading(): boolean {
    return !!this.#activeReload || !this.services.workspace.WorkspaceManager.isReady
  }

  #activeReload: Promise<void> | null = null
  async reloadProjects(cancelToken?: Cancellation.CancellationToken): Promise<void> {
    if (this.#activeReload) {
      logger.debug`reload projects is already in progress, waiting`
      return await this.#activeReload.catch(() => {
        // ignore errors
      })
    }
    logger.debug`schedule reload projects`
    this.#activeReload = Promise.resolve()
      .then(() => this._reloadProjects(cancelToken))
      .catch(error => {
        if (!isOperationCancelled(error)) {
          logger.warn('Failed to reload projects', { error })
        }
        return Promise.reject(error)
      })
      .finally(() => {
        this.#activeReload = null
      })

    return await this.#activeReload
  }

  protected async _reloadProjects(cancelToken?: Cancellation.CancellationToken): Promise<void> {
    const folders = this.services.workspace.WorkspaceManager.workspaceFolders
    if (!folders || folders.length === 0) {
      logger.warn('Failed to reloadProjects, no workspace folders found')
      return
    }
    logger.debug`start reload projects`
    const configFiles = [] as URI[]
    for (const folder of folders) {
      const folderUri = URI.parse(folder.uri)
      logger.debug`scan projects in ${folderUri.fsPath}`
      try {
        const files = await this.services.workspace.FileSystemProvider.scanProjectFiles(folderUri)
        for (const file of files) {
          logger.debug`found config ${UriUtils.relative(folderUri, file.uri)}`
          configFiles.push(file.uri)
        }
      } catch (error) {
        logger.warn('Failed on scanProjectFiles in {folder}', { folder: folderUri.fsPath, error })
      }
    }
    const registered = this.#state.registered
    if (configFiles.length === 0) {
      if (registered.length === 0) {
        logger.warning('No config files found')
        return
      }
      logger.warning('no config files found, but {count} projects were registered before', {
        count: registered.length,
      })
      logger.warning('reset')
    }

    // Sort config files hierarchically, ensuring consistent order
    configFiles.sort(compareUri)

    // Existing projects before reload, by config file URI
    const existing = new Map(registered.map(p => [p.configUri.toString(), p]))

    this.#sources = []
    this.#rebuild()
    for (const uri of configFiles) {
      try {
        await this.registerConfigFile(uri)
      } catch (error) {
        logger.warn(loggable(error))
        // Did we have a project before?
        const restore = existing.get(uri.toString())
        if (restore) {
          logger.debug`Update failed, restore project ${restore.id}`
          await this.registerProject({ config: restore.config, configUri: restore.configUri }).catch(error => {
            logger.warn(`fail to restore project ${restore.id}, ignoring`, { error })
          })
        }
      }
    }
    this.notifyListeners()
    if (this.services.workspace.WorkspaceManager.isReady) {
      await this.services.workspace.WorkspaceManager.rebuildAll(cancelToken)
    }
  }

  /**
   * The id of the project registered with the config: the one it has already,
   * or a new one if the project is new or its name is changed.
   */
  protected projectIdFor(config: LikeC4ProjectConfig, existing: Project | undefined): ProjectId {
    if (!existing) {
      const id = this.uniqueProjectId(config.name)
      logger.info`add ${id}`
      return id
    }
    if (existing.config.name === config.name) {
      return existing.id
    }
    logger.info`project name changed from ${existing.config.name} to ${config.name}`
    logger.info`remove ${existing.id}`
    const id = this.uniqueProjectId(config.name)
    logger.info`add ${id}`
    return id
  }

  protected uniqueProjectId(name: string): ProjectId {
    const currentIds = new Set(map(this.#sources, prop('id')))
    let id = name as ProjectId
    if (!currentIds.has(id)) {
      return id
    }
    logger.warn`Project "${name}" already exists, generating unique ID`
    let i = 1
    while (currentIds.has(id)) {
      id = `${name}-${i++}` as ProjectId
    }
    return id
  }

  public async rebuildProjects(projectIds: ProjectId[], cancelToken?: Cancellation.CancellationToken): Promise<void> {
    const state = this.#state
    const projects = projectIds.flatMap(id => {
      if (id === ProjectsManager.DefaultProjectId) {
        return state.default
      }
      return state.registered.find(p => p.id === id) ?? []
    })
    if (projects.length === 0) {
      logger.info`Rebuilding all documents `
      return await this.services.workspace.WorkspaceManager.rebuildAll(cancelToken)
    }

    const docs = this.services.workspace.LangiumDocuments
      .sorted
      .filter(doc => {
        const uri = normalizeUri(doc.uri)
        return projects.some(project => project.isInScope(uri))
      })
      .map(doc => doc.uri)
    // The documents that import from a changed project are linked again because of its manifest
    const manifests = this.syncManifests()
    // If no documents are found, return early
    if (docs.length === 0 && manifests.changed.length === 0 && manifests.deleted.length === 0) {
      logger.trace`no documents found for projects ${projects.map(p => p.id)}, skipping rebuild`
      return
    }

    logger.info`rebuild projects (documents: ${docs.length})`
    await this.services.workspace.DocumentBuilder
      .update([...docs, ...manifests.changed], manifests.deleted, cancelToken)
      .catch(error => {
        logger.warn('Failed to rebuild project', {
          error,
        })
      })
  }

  /**
   * Returns all include paths from all projects.
   * Used by WorkspaceManager to scan additional directories for C4 files.
   */
  public getAllIncludePaths(): Array<{
    projectId: ProjectId
    includePath: URI
    includeConfig: IncludeConfig
  }> {
    const result: Array<{
      projectId: ProjectId
      includePath: URI
      includeConfig: IncludeConfig
    }> = []
    for (const project of this.#state.registered) {
      if (project.includePaths) {
        for (const includePath of project.includePaths) {
          result.push({
            projectId: project.id,
            includePath: includePath.uri,
            includeConfig: project.includeConfig,
          })
        }
      }
    }
    return result
  }

  /**
   * Register a listener to be called when the projects configuration has changed.
   * @returns A disposable that can be used to unregister the callback.
   */
  public onProjectsUpdate(callback: () => void): Disposable {
    this.#updateListeners.push(callback)
    return Disposable.create(() => {
      const index = this.#updateListeners.indexOf(callback)
      if (index >= 0) {
        this.#updateListeners.splice(index, 1)
      }
    })
  }

  /**
   * Documents the project includes, see {@link Project.documents}
   */
  documentsOf(project: Project): ReadonlyArray<LikeC4LangiumDocument> {
    return this.services.workspace.LangiumDocuments.projectDocuments(project)
  }

  /**
   * Elements of the model of the project, see {@link Project.elements}
   */
  elementsOf(project: Project): ProjectElements {
    return this.likec4.likec4.FqnIndex.of(project)
  }

  /**
   * Elements of the deployment model of the project, see {@link Project.deployments}
   */
  deploymentsOf(project: Project): ProjectElements {
    return this.likec4.likec4.DeploymentsIndex.of(project)
  }

  /**
   * The texts of the manifests as the documents have them, by URI.
   */
  #manifests = new Map<string, string>()

  /**
   * Brings the manifests of the projects in line with the projects, see {@link projectManifestUri}.
   * Returns the manifests to pass to `DocumentBuilder.update`: the new and the changed ones, and the ones
   * of the projects that are gone.
   *
   * The documents of the new manifests are added here: the update takes a URI without a document
   * for a file, and looks for it in the file system.
   */
  syncManifests(): { changed: URI[]; deleted: URI[] } {
    const state = this.#state
    const manifests = new Map(
      this.projects.map(project => [
        projectManifestUri(project.id).toString(),
        projectManifestText(project.id, state.dependencyNames(project)),
      ]),
    )
    const changed = [] as URI[]
    const deleted = [] as URI[]
    const { LangiumDocuments, LangiumDocumentFactory } = this.services.workspace
    for (const [key, text] of manifests) {
      if (this.#manifests.get(key) === text) {
        continue
      }
      const uri = URI.parse(key)
      if (!LangiumDocuments.hasDocument(uri)) {
        LangiumDocuments.addDocument(LangiumDocumentFactory.fromString(text, uri))
      }
      changed.push(uri)
    }
    for (const uri of this.#manifests.keys()) {
      if (!manifests.has(uri)) {
        deleted.push(URI.parse(uri))
      }
    }
    this.#manifests = manifests
    return { changed, deleted }
  }

  /**
   * The text of the manifest with the given URI, undefined for any other document.
   * No file system has it: the document factory reads it here.
   */
  manifestText(uri: URI): string | undefined {
    return this.#manifests.get(uri.toString())
  }

  /**
   * The project a name stands for in the imports of the project, see {@link Project.dependency}
   */
  dependencyOf(project: Project, name: string): Project | undefined {
    return this.#state.dependency(project, name)
  }

  #likec4: LikeC4Services | undefined
  /**
   * Services of the language: what a project has is read from its documents.
   * Kept here, the projects are asked for every reference.
   */
  protected get likec4(): LikeC4Services {
    return this.#likec4 ??= nonNullable(
      this.services.ServiceRegistry.all.find((services): services is LikeC4Services => 'likec4' in services),
      'LikeC4 services are not registered',
    )
  }

  private getWorkspaceFolder(): URI {
    try {
      return this.services.workspace.WorkspaceManager.workspaceUri
    } catch (error) {
      logger.warn('Failed to get workspace URI, using default folder', { error })
      return URI.file('/')
      // ignore - workspace not initialized
    }
  }

  private notifyListeners() {
    // Copy to avoid modification during iteration
    const listeners = [...this.#updateListeners]
    for (const listener of listeners) {
      try {
        listener()
      } catch (e) {
        logger.warn(loggable(e))
      }
    }
  }

  /**
   * Warns when the include paths of the project overlap with other projects
   */
  private warnIfIncludePathsOverlap(project: Project): void {
    if (!project.includePaths) {
      return
    }
    for (const includePath of project.includePaths) {
      // Check if this include path overlaps with another project's folder
      for (const otherProject of this.#state.registered) {
        if (otherProject.id === project.id) continue

        if (overlaps(includePath, otherProject)) {
          logger.warn(
            'Project "{projectId}" include path "{includePath}" overlaps with project "{otherProjectId}" folder. ' +
              'Files in overlapping areas will only belong to one project.',
            { projectId: project.id, includePath: includePath.folder, otherProjectId: otherProject.id },
          )
        }

        // Check if this include path overlaps with another project's include paths
        otherProject.includePaths?.forEach((otherIncludePath) => {
          if (hasAmbiguousIncludePathOverlap(includePath, otherIncludePath)) {
            logger.warn(
              'Project "{projectId}" include path "{includePath}" overlaps with project "{otherProjectId}" ' +
                'include path "{otherIncludePath}". Files in overlapping areas will only belong to one project.',
              {
                projectId: project.id,
                includePath: includePath.folder,
                otherProjectId: otherProject.id,
                otherIncludePath: otherIncludePath.folder,
              },
            )
          }
        })
      }
    }
  }

  /**
   * Reports the `dependencies` entries that lead to the project itself. Projects may depend on each other,
   * but a project has nothing to import from itself: such an entry is ignored, see {@link ProjectsState}.
   */
  private reportDependenciesOnItself(project: Project): void {
    for (const [name, path] of Object.entries(project.config.dependencies ?? {})) {
      if (ProjectFolder(UriUtils.resolvePath(project.folderUri, path)) === project.folder) {
        logger.error(
          'Project "{projectId}" cannot depend on itself: "{name}" in dependencies leads to its own folder and is ignored',
          { projectId: project.id, name },
        )
      }
    }
  }

  private warnIfConfigOverride(project: Project, configUri: URI): void {
    try {
      const [prev, next] = map([project.configUri, configUri], UriUtils.basename)
      if (prev !== next) {
        logger.warn`config ${next} overrides ${prev} in folder ${project.folder}`
      }
    } catch {
      // ignore
    }
  }

  #pendingReloads = new Set<string>()
  // No timeout: p-queue does not cancel timed out tasks, it only frees the slot and breaks serialization
  #reloadQueue = new PQueue({ concurrency: 1 })
  /**
   * Aborted to cancel scheduled reloads.
   * Not passed to the queue: p-queue frees the slot of an aborted running task, and the reload would run
   * concurrently with the next one. Instead, a cancelled task completes immediately when it starts.
   */
  #reloadAbort = new AbortController()
  private scheduleReloadProject(projectConfigUri: string): void {
    if (this.#pendingReloads.has(projectConfigUri)) {
      return
    }
    this.#pendingReloads.add(projectConfigUri)

    // add delay on first reload to debounce rapid changes
    const delayMs = this.#pendingReloads.size === 1 ? 250 : 50
    const signal = this.#reloadAbort.signal
    void this.#reloadQueue.add(async () => {
      if (!signal.aborted) {
        await delay(delayMs)
      }
    })
    void this.#reloadQueue.add(async () => {
      // Check if aborted before starting the reload
      if (signal.aborted) {
        this.#pendingReloads.delete(projectConfigUri)
        return
      }
      try {
        await this.services.workspace.WorkspaceLock.write(async (token) => {
          // Remove before reading the config, so changes made during the reload schedule a new one
          this.#pendingReloads.delete(projectConfigUri)
          if (signal.aborted) {
            throw OperationCancelled
          }
          await this.registerConfigFile(URI.parse(projectConfigUri), token)
        })
      } catch (error) {
        logger.warn(loggable(error))
      }
    })
  }

  /**
   * Whether the given folder contains a project folder or an include path of some project
   * (i.e. deleting the folder removes them)
   */
  private hasProjectsInside(folder: string): boolean {
    const parent = ProjectFolder(folder)
    return this.#state.registered.some(p =>
      p.folder.startsWith(parent) || (p.includePaths?.some(i => i.folder.startsWith(parent)) ?? false)
    )
  }

  /**
   * Cancels scheduled (not started) reloads, a running reload completes.
   * (`PQueue.clear()` is not used: it drops the tasks and their promises never settle)
   */
  private cancelScheduledReloads(): void {
    this.#reloadAbort.abort()
    this.#reloadAbort = new AbortController()
    this.#pendingReloads.clear()
  }
}
