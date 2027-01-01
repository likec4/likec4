// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { NonEmptyArray, NonEmptyReadonlyArray } from '@likec4/core'
import type { SetOptional, Tagged } from 'type-fest'
import type { LikeC4SharedServices, WorkspaceSettings } from '../module'
import {
  type IncludeConfig,
  type LikeC4ProjectConfig,
  type LikeC4ProjectConfigInput,
  isLikeC4Config,
  LikeC4ProjectConfigOps,
} from '@likec4/config'
import { ProjectId } from '@likec4/core/types'
import {
  compareNaturalHierarchically,
  DefaultMap,
  delay,
  getOrCreate,
  invariant,
  isString,
  nonNullable,
  objectHash,
  onNextTick,
  stringHash,
} from '@likec4/core/utils'
import { loggable, wrapError } from '@likec4/log'
import {
  type Cancellation,
  type LangiumDocument,
  type TextDocument,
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
  find,
  hasAtLeast,
  isEmptyish,
  isNullish,
  isTruthy,
  map,
  omit,
  pipe,
  piped,
  prop,
  purry,
  sort,
} from 'remeda'
import {
  cleanDoubleSlashes,
  hasProtocol,
  isRelative,
  joinRelativeURL,
  joinURL,
  withoutTrailingSlash,
  withTrailingSlash,
} from 'ufo'
import { FileChangeType } from 'vscode-languageserver-protocol'
import { isLikeC4Builtin } from '../likec4lib'
import { logger as mainLogger } from '../logger'
import { AutoDispose, safeCall } from '../utils'

const logger = mainLogger.getChild('projects')

// string containing URI with protocol and path
export type NormalizedUri = Tagged<string, 'NormalizedUri'>

export type DocOrUri = LangiumDocument | TextDocument | string | URI

function isLangiumDocument(doc: DocOrUri): doc is LangiumDocument {
  return typeof doc === 'object' && 'uri' in doc && URI.isUri(doc.uri)
}

function normalizeUri(uri: DocOrUri): NormalizedUri {
  uri = isLangiumDocument(uri) ? uri.uri : uri
  if (URI.isUri(uri)) {
    return uri.toString() as NormalizedUri
  }
  if (typeof uri === 'string') {
    if (hasProtocol(uri, { acceptRelative: false, strict: true })) {
      return uri as NormalizedUri
    }
    return URI.file(uri).toString() as NormalizedUri
  }
  invariant(typeof uri.uri === 'string', 'Expected document to have uri')
  return uri.uri as NormalizedUri
}

function docToUri(uri: DocOrUri): URI | NormalizedUri {
  if (typeof uri === 'string') {
    if (hasProtocol(uri, { acceptRelative: false, strict: true })) {
      return uri as NormalizedUri
    }
    return URI.file(uri).toString() as NormalizedUri
  }
  // We may receive URI object from some other sources, i.e new instances
  if (URI.isUri(uri)) {
    return uri.toString() as NormalizedUri
  }
  return typeof uri.uri === 'string' ? uri.uri as NormalizedUri : uri.uri
}

const windowsDrivePath = /^\/?([A-Za-z]):(?=\/|$)/

function normalizeWindowsDrivePath(path: string): string {
  return path.replace(windowsDrivePath, (_, drive: string) => `/${drive.toLowerCase()}:`)
}

function uriPathForMatcher(uri: DocOrUri): string {
  uri = isLangiumDocument(uri) ? uri.uri : uri
  if (URI.isUri(uri)) {
    return normalizeWindowsDrivePath(uri.path)
  }
  uri = typeof uri === 'string' ? uri : uri.uri
  return normalizeWindowsDrivePath(URI.parse(uri).path)

}

/**
 * Compare function to ensure consistent order
 */
const compare = compareNaturalHierarchically('/', true)
const compareUri = (a: URI, b: URI) => compare(withoutTrailingSlash(a.path), withoutTrailingSlash(b.path))

type WithFolder = ProjectFolder | {
  folder: ProjectFolder
}

/**
 * Returns a predicate that checks if the given path is included in the project folder.
 */
function isParentFolderFor(uri: NormalizedUri) {
  return (withFolder: WithFolder) => uri.startsWith(isString(withFolder) ? withFolder : withFolder.folder)
}

function _overlaps(folderA: WithFolder, folderB: WithFolder): boolean {
  const a = isString(folderA) ? folderA : folderA.folder
  const b = isString(folderB) ? folderB : folderB.folder
  return a === b || a.startsWith(b) || b.startsWith(a)
}

function sameFolder(folderA: WithFolder, folderB: WithFolder): boolean {
  const a = isString(folderA) ? folderA : folderA.folder
  const b = isString(folderB) ? folderB : folderB.folder
  return a === b
}

function hasAmbiguousIncludePathOverlap(
  includePath: { folder: ProjectFolder },
  otherIncludePath: { folder: ProjectFolder },
): boolean {
  return _overlaps(includePath, otherIncludePath) && !sameFolder(includePath, otherIncludePath)
}

function overlaps(folderA: WithFolder, folderB: WithFolder): boolean
function overlaps(folderA: WithFolder): (folderB: WithFolder) => boolean
function overlaps(...args: unknown[]) {
  return purry(_overlaps, args)
}

function _includes(project: ProjectData, docUri: NormalizedUri): boolean {
  if (docUri.startsWith(project.folder) || (project.includePaths?.some(isParentFolderFor(docUri)))) {
    return !_excludes(project, docUri)
  }
  return false
}
function _isInScope(project: ProjectData, docUri: NormalizedUri): boolean {
  return docUri.startsWith(project.folder) || (project.includePaths?.some(isParentFolderFor(docUri)) ?? false)
}
function _excludes(project: ProjectData, docUri: NormalizedUri): boolean {
  return project.exclude?.(uriPathForMatcher(docUri)) ?? false
}

/**
 * Returns true if the document is part of the project.
 */
function includes(project: ProjectData, doc: NormalizedUri): boolean
function includes(doc: NormalizedUri): (project: ProjectData) => boolean
function includes(...args: unknown[]) {
  return purry(_includes, args)
}

function isInScope(project: ProjectData, doc: NormalizedUri): boolean
function isInScope(doc: NormalizedUri): (project: ProjectData) => boolean
function isInScope(...args: unknown[]) {
  return purry(_isInScope, args)
}

/**
 * Returns true if the document is excluded from the project.
 */
function excludes(project: ProjectData, doc: NormalizedUri): boolean
function excludes(doc: NormalizedUri): (project: ProjectData) => boolean
function excludes(...args: unknown[]) {
  return purry(_excludes, args)
}

/**
 * A tagged string that represents a project folder URI (with trailing slash).
 * Used in `startsWith` checks to determine if a document belongs to a project.
 */
export type ProjectFolder = Tagged<string, 'ProjectFolder'>
export function ProjectFolder(folder: URI | string): ProjectFolder {
  folder = normalizeUri(folder)
  return withTrailingSlash(folder) as ProjectFolder
}

export interface Project {
  id: ProjectId
  folderUri: URI
  config: LikeC4ProjectConfig
}

export interface ProjectData extends Project {
  id: ProjectId
  folder: ProjectFolder
  config: LikeC4ProjectConfig

  configUri: URI
  folderUri: URI

  exclude?: {
    (test: string): boolean
  }
  /**
   * Resolved include paths with both URI and folder string representations.
   * These are additional directories that are part of this project.
   */
  includePaths?: NonEmptyArray<{
    uri: URI
    folder: ProjectFolder
  }>
  /**
   * Normalized include configuration (paths, maxDepth, fileThreshold).
   */
  includeConfig: IncludeConfig

  /**
   * Hash of the project configuration
   */
  hash: string
}

const compareProjectByFolder = (a: ProjectData, b: ProjectData) => compareUri(a.folderUri, b.folderUri)
/**
 * Sort projects by the number of segments in the folder path (deepest first).
 */
function ensureProjectsOrder(projects: ProjectData[]): ReadonlyArray<ProjectData> {
  if (projects.length <= 1) {
    return projects
  }
  return sort(projects, compareProjectByFolder)
}

const DefaultProject = {
  id: 'default' as ProjectId,
  config: {
    name: 'default',
    exclude: ['**/node_modules/**'],
  },
  exclude: picomatch('**/node_modules/**', { dot: true }),
  includeConfig: { paths: [], maxDepth: 3, fileThreshold: 30 } as IncludeConfig,
}

function isExcludedByDefault(uri: DocOrUri): boolean {
  return DefaultProject.exclude(uriPathForMatcher(uri))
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

export class ProjectsManager extends AutoDispose {
  /**
   * The global project ID used for all documents
   * that are not part of a specific project.
   */
  static readonly DefaultProjectId = DefaultProject.id

  #updateListeners = [] as Array<() => void>

  /**
   * Configured default project ID - the single project from {@link WorkspaceSettings.includeProjects},
   * if it is registered
   */
  get #configuredDefault(): ProjectId | undefined {
    const id = this.#defaultFromSettings
    return id && this.#projects.some(p => p.id === id) ? id : undefined
  }

  /**
   * The single project from {@link WorkspaceSettings.includeProjects}
   */
  readonly #defaultFromSettings: ProjectId | undefined

  /**
   * Workspace-level exclude matcher from VS Code settings (likec4.exclude).
   */
  #workspaceExclude: ((test: string) => boolean) | undefined = undefined

  /**
   * Registered projects.
   * Sorted descending by the number of segments in the folder path.
   * This ensures that the most specific project is used for a document.
   */
  #projects = [] as ReadonlyArray<ProjectData>

  /**
   * This is a cached lookup for performance.
   */
  #projectById = new DefaultMap((id: ProjectId): ProjectData => {
    if (id === ProjectsManager.DefaultProjectId) {
      const workspaceFolder = this.getWorkspaceFolder()
      const configUri = UriUtils.joinPath(workspaceFolder, 'likec4.config.json')
      const folder = ProjectFolder(workspaceFolder)
      return {
        id,
        config: DefaultProject.config,
        folder,
        folderUri: URI.parse(folder),
        configUri,
        exclude: DefaultProject.exclude,
        includeConfig: { ...DefaultProject.includeConfig },
        hash: stringHash(folder || 'default'),
      }
    }
    return nonNullable(this.#projects.find(p => p.id === id), `Project ${id} not found`)
  })

  #excludedDocuments = new DefaultMap((docuri: NormalizedUri | URI): boolean => {
    if (typeof docuri !== 'string') {
      return this.#excludedDocuments.get(normalizeUri(docuri))
    }
    // Workspace-level excludes (from VS Code settings) take precedence
    if (this.isExcludedByWorkspace(docuri)) {
      return true
    }
    const owner = this.findOwnerProject(docuri)
    if (!owner) {
      if (this.#projects.some(isInScope(docuri))) {
        return !this.#projects.some(includes(docuri))
      }
      return isExcludedByDefault(docuri)
    }
    // if the document is excluded by the owner project
    if (excludes(owner, docuri)) {
      // and not included explicitly by another project (projects around the owner do not own its files)
      return !this.#projects.some(p => includes(p, docuri) && !!p.includePaths?.some(isParentFolderFor(docuri)))
    }
    return false
  })

  #includedByProject = new DefaultMap((_key: ProjectId) => new Map<NormalizedUri | URI, boolean>())

  #uriToProjects = new Map<NormalizedUri, ProjectData[]>()

  /**
   * This is a cached lookup for performance.
   */
  #ownerOf = new DefaultMap((docuri: NormalizedUri | URI): ProjectData | null => {
    if (typeof docuri !== 'string') {
      return this.#ownerOf.get(normalizeUri(docuri))
    }
    return this.findOwnerProject(docuri) ?? null
  })

  constructor(protected services: LikeC4SharedServices, settings?: WorkspaceSettings) {
    super(services)
    const [single, ...rest] = settings?.includeProjects ?? []
    this.#defaultFromSettings = single && rest.length === 0 ? ProjectId(single) : undefined
    this.onDispose(
      Disposable.create(async () => {
        this.cancelScheduledReloads()
        if (this.#reloadQueue.pending) {
          await this.#reloadQueue.onIdle()
        }
        this.clearCaches()
        ;(this.#projects as any[]).length = 0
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

  clearCaches(): void {
    logger.trace('clearCaches')
    this.#projectById.clear()
    this.#ownerOf.clear()
    this.#excludedDocuments.clear()
    this.#includedByProject.clear()
    this.#uriToProjects.clear()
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
        this.clearCaches()
      }
    }
  }

  /**
   * Returns:
   *  - configured default project ID if set
   *  - the default project ID if there are no projects.
   *  - the ID of the only project
   *  - undefined if there are multiple projects.
   */
  get defaultProjectId(): ProjectId | undefined {
    const configured = this.#configuredDefault
    if (configured) {
      return configured
    }
    if (hasAtLeast(this.#projects, 1)) {
      if (this.#projects.length > 1) {
        return undefined
      }
      return this.#projects[0].id
    }
    return ProjectsManager.DefaultProjectId
  }

  get default(): ProjectData {
    return this.#projectById.get(this.defaultProjectId ?? ProjectsManager.DefaultProjectId)
  }

  get all(): NonEmptyReadonlyArray<ProjectId> {
    if (hasAtLeast(this.#projects, 1)) {
      const ids: NonEmptyArray<ProjectId> = [
        ...map(this.#projects, prop('id')),
        DefaultProject.id,
      ]
      // if default project is set, ensure it is first
      const configured = this.#configuredDefault
      if (configured) {
        const idx = ids.findIndex(p => p === configured)
        if (idx > 0) {
          ids.splice(idx, 1)
          ids.unshift(configured)
        }
      }
      return ids
    }
    return [DefaultProject.id]
  }

  getProject(arg: ProjectId | LangiumDocument): ProjectData {
    const id = typeof arg === 'string' ? arg : this.ownerProjectId(arg)
    return this.#projectById.get(id)
  }

  /**
   * Returns all projects that overlap with the specified folder (is parent or child)
   */
  findOverlaped(folder: URI | string): ReadonlyArray<ProjectData> {
    if (this.#projects.length === 0) {
      return []
    }
    const overlapsWith = overlaps(ProjectFolder(folder))
    const isInsideOrIncludes = (p: ProjectData) =>
      overlapsWith(p) || (!!p.includePaths && !!find(p.includePaths, overlapsWith))
    return this.#projects.filter(isInsideOrIncludes)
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
    if (projectId) {
      invariant(this.#projects.some(p => projectId === p.id), `Project ID ${projectId} is not registered`)
      return projectId
    }
    return nonNullable(
      this.defaultProjectId,
      () => `Specify exact project, known: [${map(this.#projects, prop('id')).join(', ')}]`,
    )
  }
  /**
   * Validates and ensures the project data.
   * If projectId is not specified, returns default project
   *
   * If there are multiple projects and default project is not set, throws an error
   *
   * @see ensureProjectId - to validate project ID only
   */
  ensureProject(projectId?: ProjectId | undefined): ProjectData {
    projectId = this.ensureProjectId(projectId)
    return this.getProject(projectId)
  }

  hasMultipleProjects(): boolean {
    return this.#projects.length > 1
  }

  /**
   * Checks if given document (or URI) must be excluded from processing.
   */
  isExcluded(document: DocOrUri): boolean
  /**
   * Checks if given document (or URI) must be excluded in the context of the project.
   */
  isExcluded(projectId: ProjectId, document: DocOrUri): boolean
  isExcluded(...args: [DocOrUri] | [ProjectId, DocOrUri]): boolean {
    const doc = args.length === 1 ? args[0] : args[1]
    // Exclude built-in documents - they are processed by the language server
    if (isLangiumDocument(doc) && isLikeC4Builtin(doc)) {
      return true
    }
    if (args.length === 1) {
      return this.#excludedDocuments.get(docToUri(doc))
    }
    const project = this.#projectById.get(args[0])
    return excludes(project, normalizeUri(doc))
  }

  /**
   * Checks if the specified document is included by the project:
   * - if the document belongs to the project and is not excluded
   * - if the document is included by the project
   */
  isIncluded(projectId: ProjectId, document: LangiumDocument | URI | string): boolean {
    if (isLikeC4Builtin(document)) {
      return false
    }
    const key = docToUri(document)

    // Workspace-level excludes (from VS Code settings) take precedence
    // If there are no projects, check if document is not excluded
    if (!hasAtLeast(this.#projects, 1)) {
      return !(this.isExcludedByWorkspace(key) || isExcludedByDefault(key))
    }

    const cache = this.#includedByProject.get(projectId)
    return getOrCreate(
      cache,
      key,
      piped(
        (_doc: URI | NormalizedUri): { uri: NormalizedUri; included: boolean } => {
          const uri = typeof _doc === 'string' ? _doc : normalizeUri(_doc)

          const result = (included: boolean) => ({ uri, included })

          if (this.isExcludedByWorkspace(uri)) {
            return result(false)
          }
          // If context is default project
          // - document does not belong to any project
          // - document is not excluded
          const configuredDefault = this.#configuredDefault
          if (projectId === ProjectsManager.DefaultProjectId || projectId === configuredDefault) {
            // Documents outside of every project belong to the configured default project (if any)
            const isOrphan = !this.#ownerOf.get(uri) && !this.#excludedDocuments.get(uri)
            if (projectId === ProjectsManager.DefaultProjectId) {
              return result(isOrphan && !configuredDefault)
            }
            if (isOrphan) {
              return result(true)
            }
          }
          const project = this.#projectById.get(projectId)
          if (!includes(project, uri)) {
            return result(false)
          }
          // A document of a nested project belongs to that project only, unless this project includes it explicitly
          const owner = this.#ownerOf.get(uri)
          return result(!owner || owner.id === project.id || !!project.includePaths?.some(isParentFolderFor(uri)))
        },
        ({ uri, included }): boolean => {
          // If the normalized URI is different from the key, cache the result
          if (uri !== key) {
            cache.set(uri, included)
          }
          return included
        },
      ),
    )
  }

  /**
   * Returns all projects that include the given document:
   * the owner and the projects that have it in their include paths.
   * Returns an empty array if the document is excluded.
   *
   * The result is cached until projects change, do not mutate it.
   */
  projectsForDocument(document: LangiumDocument | URI | string): ProjectData[] {
    return getOrCreate(this.#uriToProjects, normalizeUri(document), (uri) => {
      const found = [] as ProjectData[]
      if (this.isExcluded(uri)) {
        return found
      }
      for (const projectId of this.all) {
        if (this.isIncluded(projectId, uri)) {
          found.push(this.getProject(projectId))
        }
      }
      if (logger.isEnabledFor('trace')) {
        logger.trace`projects including ${uri.toString()}: ${found.map(p => p.id)}`
      }
      return found
    })
  }

  /**
   * Registers likec4 project by config file.
   */
  async registerConfigFile(configUri: URI, cancelToken?: Cancellation.CancellationToken): Promise<ProjectData> {
    if (this.isExcludedByWorkspace(configUri)) {
      throw new Error(
        `Skipping project config, path ${configUri.fsPath} is excluded by editor settings`,
      )
    }
    if (isExcludedByDefault(configUri)) {
      throw new Error(
        `Failed to register project config, path ${configUri.fsPath} is excluded by default: ${
          DefaultProject.config.exclude.map(p => `"${p}"`).join(', ')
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
   * If there is some project registered at same folder, it will be reloaded.
   */
  async registerProject(
    opts: RegisterProjectOptions,
    cancelToken?: Cancellation.CancellationToken,
  ): Promise<ProjectData> {
    const config = LikeC4ProjectConfigOps.validate(opts.config)
    const {
      configUri,
      folder,
      folderUri,
    } = parseRegisterOptions(opts)
    const includeConfig = LikeC4ProjectConfigOps.normalizeInclude(config.include)

    // find project by folder, config file can be renamed
    let project = this.#projects.find(p => p.folder === folder)
    if (!project) {
      project = withProjectHash({
        id: this.uniqueProjectId(config.name),
        config,
        folder,
        configUri,
        folderUri,
        includeConfig,
      })

      // add new project and sort
      this.#projects = ensureProjectsOrder([...this.#projects, project])
      logger.info`add ${project.id}`
    } else {
      // if project name is changed, unregister and re-register
      if (project.config.name !== config.name) {
        logger
          .info`project name changed from ${project.config.name} to ${config.name}`
        logger.info`remove ${project.id}`
        project.id = this.uniqueProjectId(config.name)
        logger.info`add ${project.id}`
      } else {
        // Check if project has structural changes
        const newHash = computeProjectHash({
          id: project.id,
          config,
          includeConfig,
          configUri,
          folder,
        })
        if (project.hash === newHash) {
          // Update reference to config object to avoid stale config
          project.config = config
          logger.trace`project ${project.id} has no structural changes, skipping reload`
          return project
        }
      }

      this.warnIfConfigOverride(project, configUri)

      // update fields
      project.config = config
      project.folder = folder
      project.folderUri = folderUri
      project.configUri = configUri
      project.includeConfig = includeConfig
      project.hash = computeProjectHash(project)
    }

    // Ignore Errors if any
    safeCall(() => this.updateIncludesExcludes(project))

    if (this.isInitiatingOrReloading) {
      // Rebuild projects will notify listeners
      return project
    }

    // Reset cached data
    this.clearCaches()
    this.notifyListeners()

    // Projects around a nested project change their documents too, so they are rebuilt as well
    const affected = this.#projects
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
   * Determines which project the given document belongs to.
   * If the document does not belong to any project, returns the default project ID.
   */
  ownerProjectId(document: LangiumDocument | URI | string): ProjectId {
    return this.#ownerOf.get(docToUri(document))?.id
      // if no owner, return default project
      ?? this.#configuredDefault
      ?? ProjectsManager.DefaultProjectId
  }

  protected findOwnerProject(uri: NormalizedUri): ProjectData | undefined {
    if (this.#projects.length === 0) {
      return undefined
    }
    const hasThisDoc = isParentFolderFor(uri)

    // first find the first parent project
    return this.#projects.find(hasThisDoc)
      // Otherwise, check if the document is included by any project
      ?? this.#projects.find(includes(uri))
      // if not part of any project, return undefined
      ?? undefined
  }

  /**
   * Returns path to the document relative to the project folder.
   * If the document does not belong to any project, returns the document URI as string.
   */
  relativePath(document: LangiumDocument | URI | string): string {
    const documentUri = docToUri(document)
    const project = this.#ownerOf.get(documentUri)
    if (!project) {
      return isString(documentUri) ? documentUri : documentUri.toString()
    }
    return UriUtils.relative(project.folderUri, documentUri)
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
    if (configFiles.length === 0) {
      if (this.#projects.length === 0) {
        logger.warning('No config files found')
        return
      }
      logger.warning('no config files found, but {count} projects were registered before', {
        count: this.#projects.length,
      })
      logger.warning('reset')
    }

    // Sort config files hierarchically, ensuring consistent order
    configFiles.sort(compareUri)

    // Existing projects before reload, by config file URI
    const existing = new Map(this.#projects.map(p => [p.configUri.toString(), p]))

    this.#projects = []
    this.#projectById.clear()
    for (const uri of configFiles) {
      try {
        await this.registerConfigFile(uri)
      } catch (error) {
        logger.warn(loggable(error))
        // Did we have a project before?
        const restore = existing.get(uri.toString())
        if (restore) {
          logger.debug`Update failed, restore project ${restore.id}`
          await this.registerProject(restore).catch(error => {
            logger.warn(`fail to restore project ${restore.id}, ignoring`, { error })
          })
        }
      }
    }
    this.clearCaches()
    this.notifyListeners()
    if (this.services.workspace.WorkspaceManager.isReady) {
      await this.services.workspace.WorkspaceManager.rebuildAll(cancelToken)
    }
  }

  protected uniqueProjectId(name: string): ProjectId {
    const currentIds = new Set(map(this.#projects, prop('id')))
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
    const projects = projectIds.flatMap(id => {
      if (id === ProjectsManager.DefaultProjectId) {
        return this.getProject(id)
      }
      return this.#projects.find(p => p.id === id) ?? []
    })
    if (projects.length === 0) {
      logger.info`Rebuilding all documents `
      return await this.services.workspace.WorkspaceManager.rebuildAll(cancelToken)
    }

    const _includes = (doc: LangiumDocument) => {
      const uri = normalizeUri(doc.uri)
      return projects.some(project => isInScope(project, uri))
    }

    const docs = this.services.workspace.LangiumDocuments
      .sorted
      .filter(_includes)
      .map(doc => doc.uri)
    // If no documents are found, return early
    if (docs.length === 0) {
      logger.trace`no documents found for projects ${projects.map(p => p.id)}, skipping rebuild`
      return
    }

    logger.info`rebuild projects (documents: ${docs.length})`
    this.clearCaches()
    await this.services.workspace.DocumentBuilder
      .update(docs, [], cancelToken)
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
    for (const project of this.#projects) {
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

  private updateIncludesExcludes(project: ProjectData): ProjectData {
    const config = project.config
    // Reset first
    delete project.includePaths
    delete project.exclude

    const paths = project.includeConfig.paths
    if (hasAtLeast(paths, 1)) {
      // Resolve include paths relative to project folder
      project.includePaths = map(
        paths,
        includePath => {
          const uri = UriUtils.resolvePath(project.folderUri, includePath)
          return {
            uri,
            folder: ProjectFolder(uri),
          }
        },
      )
      logger.debug`project ${project.id} include paths: ${project.includePaths.map(p => p.uri.fsPath).join(', ')}`
    }

    // Update exclude patterns
    const exclude = config.exclude
    if (isNullish(exclude)) {
      project.exclude = DefaultProject.exclude
    } else if (hasAtLeast(exclude, 1)) {
      const roots = [project.folderUri, ...map(project.includePaths ?? [], prop('uri'))]
      const patterns = roots.flatMap(root =>
        map(exclude, p => {
          if (!isRelative(p) && !p.startsWith('**')) {
            p = joinURL('**', p)
          }
          return cleanDoubleSlashes(joinRelativeURL(uriPathForMatcher(root), p))
        })
      )
      project.exclude = picomatch(patterns, {
        contains: true,
        dot: true,
      })
    }

    if (!project.includePaths) {
      return project
    }

    // Check for overlapping include paths with other projects
    for (const includePath of project.includePaths) {
      // Check if this include path overlaps with another project's folder
      for (const otherProject of this.#projects) {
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
    return project
  }

  private warnIfConfigOverride(project: ProjectData, configUri: URI): void {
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
    return this.#projects.some(p =>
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

function computeProjectHash(
  project: Pick<ProjectData, 'id' | 'config' | 'includeConfig' | 'folder' | 'configUri'>,
): string {
  return objectHash([
    project.id + project.folder + project.configUri.toString(),
    omit(project.config, [
      // These fields are not used for hash calculation
      'generators',
      'include', // include is already in includeConfig
    ]),
    project.includeConfig,
  ])
}

function withProjectHash(project: SetOptional<ProjectData, 'hash'>): ProjectData {
  return {
    ...project,
    hash: computeProjectHash(project),
  }
}
