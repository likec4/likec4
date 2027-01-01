// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { NonEmptyReadonlyArray } from '@likec4/core'
import type { Fqn, ProjectId } from '@likec4/core/types'
import type { Tagged } from 'type-fest'
import type { AstNodeDescriptionWithFqn, LikeC4LangiumDocument } from '../ast'
import { type IncludeConfig, type LikeC4ProjectConfig, LikeC4ProjectConfigOps } from '@likec4/config'
import { invariant, objectHash, stringHash } from '@likec4/core/utils'
import { type LangiumDocument, type Stream, type TextDocument, URI, UriUtils } from 'langium'
import picomatch from 'picomatch'
import { hasAtLeast, isNullish, map, omit } from 'remeda'
import { cleanDoubleSlashes, hasProtocol, isRelative, joinRelativeURL, joinURL, withTrailingSlash } from 'ufo'
import { isLikeC4Builtin } from '../likec4lib'
import { logger as mainLogger } from '../logger'

const logger = mainLogger.getChild('projects')

// string containing URI with protocol and path
export type NormalizedUri = Tagged<string, 'NormalizedUri'>

export type DocOrUri = LangiumDocument | TextDocument | string | URI

export function isLangiumDocument(doc: DocOrUri): doc is LangiumDocument {
  return typeof doc === 'object' && 'uri' in doc && URI.isUri(doc.uri)
}

export function normalizeUri(uri: DocOrUri): NormalizedUri {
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

const windowsDrivePath = /^\/?([A-Za-z]):(?=\/|$)/

export function normalizeWindowsDrivePath(path: string): string {
  return path.replace(windowsDrivePath, (_, drive: string) => `/${drive.toLowerCase()}:`)
}

/**
 * Path of the URI as the exclude patterns are matched against it
 */
export function uriPathForMatcher(uri: DocOrUri): string {
  uri = isLangiumDocument(uri) ? uri.uri : uri
  if (URI.isUri(uri)) {
    return normalizeWindowsDrivePath(uri.path)
  }
  uri = typeof uri === 'string' ? uri : uri.uri
  return normalizeWindowsDrivePath(URI.parse(uri).path)
}

/**
 * A document as the projects see it: its normalized URI and its path for the exclude patterns.
 * Several projects are asked about the same document, so it is resolved once and handed to each of them.
 */
export class DocumentRef {
  static of(document: DocOrUri | DocumentRef): DocumentRef {
    return document instanceof DocumentRef ? document : new DocumentRef(normalizeUri(document))
  }

  #path: string | undefined

  constructor(readonly uri: NormalizedUri) {}

  /**
   * Path of the URI as the exclude patterns are matched against it
   */
  get path(): string {
    return this.#path ??= uriPathForMatcher(this.uri)
  }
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

export type PathMatcher = (path: string) => boolean

/**
 * The global project ID used for all documents
 * that are not part of a specific project.
 */
export const DefaultProjectId = 'default' as ProjectId

const DefaultExcludePatterns = ['**/node_modules/**']

const DefaultProjectConfig: LikeC4ProjectConfig = {
  name: DefaultProjectId,
  exclude: DefaultExcludePatterns,
}

/**
 * The excludes of a project that has none in its config
 */
export const DefaultExclude = {
  patterns: DefaultExcludePatterns as ReadonlyArray<string>,
  matches: picomatch(DefaultExcludePatterns, { dot: true }) as PathMatcher,
}

/**
 * What a project is registered with.
 */
export interface ProjectSource {
  readonly id: ProjectId
  readonly config: LikeC4ProjectConfig
  readonly configUri: URI
  readonly folderUri: URI
  readonly folder: ProjectFolder
  /**
   * The default project does not own its folder:
   * it takes only the documents that no project has in its folder or include paths.
   */
  readonly isDefault?: boolean
}

/**
 * The source of the default project, for the workspace without projects
 * and for the documents that no project has in its folder or include paths.
 */
export function defaultProjectSource(workspaceFolder: URI): ProjectSource {
  const folder = ProjectFolder(workspaceFolder)
  return {
    id: DefaultProjectId,
    config: DefaultProjectConfig,
    configUri: UriUtils.joinPath(workspaceFolder, 'likec4.config.json'),
    folderUri: URI.parse(folder),
    folder,
    isDefault: true,
  }
}

export interface ProjectIncludePath {
  readonly uri: URI
  readonly folder: ProjectFolder
}

/**
 * Resolves the include paths of the config relative to the project folder.
 */
export function resolveIncludePaths(
  folderUri: URI,
  includeConfig: IncludeConfig,
): NonEmptyReadonlyArray<ProjectIncludePath> | undefined {
  const paths = includeConfig.paths
  if (!hasAtLeast(paths, 1)) {
    return undefined
  }
  return map(paths, (includePath): ProjectIncludePath => {
    const uri = UriUtils.resolvePath(folderUri, includePath)
    return { uri, folder: ProjectFolder(uri) }
  })
}

/**
 * What a project has to know about the workspace around it, to tell its documents on its own.
 * Given by {@link ProjectsManager}, the only one who sees all projects.
 */
export interface ProjectSurroundings {
  /**
   * Folders of the projects inside the folder of this project.
   * Their documents are not documents of this project, unless an include path reaches them.
   */
  readonly nested: ReadonlyArray<ProjectFolder>
  /**
   * Folders and include paths of all projects, given to the default project:
   * it takes the documents outside of them, the ones that no project has in its folder or include paths.
   */
  readonly claimed?: ReadonlyArray<ProjectFolder> | undefined
  /**
   * Workspace-level excludes (from the editor settings), they take precedence over the config of the project.
   */
  readonly workspaceExclude?: PathMatcher | undefined
}

/**
 * The elements of a project, of its model or of its deployment model.
 *
 * Collected from all documents of the project, including the elements added in `extend` blocks.
 */
export interface ProjectElements {
  /**
   * All elements, also the nested ones, in document order.
   * The same FQN may appear more than once if it is defined in several documents.
   */
  all(): Stream<AstNodeDescriptionWithFqn>
  /**
   * The elements with the given FQN, in document order: more than one if it is defined in several documents.
   */
  byFqn(fqn: Fqn): Stream<AstNodeDescriptionWithFqn>
  /**
   * Root elements, in document order.
   *
   * Unlike {@link childrenOf}, the result is neither deduplicated nor sorted:
   * if the same name is declared in several documents, all declarations are returned,
   * and scope lookup takes the first one (duplicates are reported by validation).
   */
  roots(): Stream<AstNodeDescriptionWithFqn>
  /**
   * Direct children of the element, sorted by name.
   * Names declared more than once are ambiguous and excluded.
   */
  childrenOf(parent: Fqn): Stream<AstNodeDescriptionWithFqn>
  /**
   * Descendants of the element with unique names:
   * first direct children (sorted by name), then deeper descendants (sorted by FQN).
   *
   * A name is excluded if it is ambiguous - declared by several children or by several deeper descendants.
   * Direct child always wins over deeper descendant with the same name
   * (even if the child itself is ambiguous and excluded).
   */
  uniqueDescendantsOf(parent: Fqn): Stream<AstNodeDescriptionWithFqn>
}

/**
 * What a project asks from the workspace.
 */
export interface ProjectHost {
  documentsOf(project: Project): ReadonlyArray<LikeC4LangiumDocument>
  elementsOf(project: Project): ProjectElements
  deploymentsOf(project: Project): ProjectElements
  dependencyOf(project: Project, name: string): Project | undefined
}

/**
 * The part of a project needed to read and write what belongs to it.
 */
export type ProjectInfo = Pick<Project, 'id' | 'folderUri' | 'config'>

/**
 * @deprecated use {@link Project}
 */
export type ProjectData = Project

/**
 * A LikeC4 project: the folder with a config file, everything below it and its include paths.
 *
 * Immutable. When the config changes, or the projects around, {@link ProjectsManager} replaces the instance,
 * so what is kept for a project does not outlive what it was computed from.
 *
 * A project answers which documents it includes, see {@link includes}. A document may be included by several
 * projects (through include paths), which one of them owns it is answered by {@link ProjectsManager.ownerOf}.
 */
export class Project {
  readonly id: ProjectId
  readonly config: LikeC4ProjectConfig
  readonly configUri: URI
  readonly folderUri: URI
  /**
   * The folder as a string with trailing slash, documents of the project start with it.
   */
  readonly folder: ProjectFolder
  /**
   * True for the project of the documents that no project has in its folder or include paths.
   */
  readonly isDefault: boolean
  /**
   * Resolved include paths, additional directories that are part of this project.
   */
  readonly includePaths: NonEmptyReadonlyArray<ProjectIncludePath> | undefined
  /**
   * Normalized include configuration (paths, maxDepth, fileThreshold).
   */
  readonly includeConfig: IncludeConfig
  /**
   * Hash of the project configuration
   */
  readonly hash: string

  readonly #source: ProjectSource
  readonly #around: ProjectSurroundings
  readonly #host: ProjectHost
  readonly #exclude: PathMatcher | undefined

  constructor(source: ProjectSource, around: ProjectSurroundings, host: ProjectHost) {
    this.#source = source
    this.#around = around
    this.#host = host
    this.id = source.id
    this.config = source.config
    this.configUri = source.configUri
    this.folderUri = source.folderUri
    this.folder = source.folder
    this.isDefault = source.isDefault === true
    this.includeConfig = LikeC4ProjectConfigOps.normalizeInclude(source.config.include)
    this.includePaths = resolveIncludePaths(source.folderUri, this.includeConfig)
    this.hash = this.isDefault ? stringHash(this.folder || DefaultProjectId) : computeProjectHash(this)
    this.#exclude = this.isDefault ? DefaultExclude.matches : buildExcludeMatcher(this)
  }

  /**
   * Whether the document is in the folder or in an include path of the project.
   * Says nothing about excludes and nested projects, see {@link includes}.
   */
  isInScope(document: DocOrUri | DocumentRef): boolean {
    const { uri } = DocumentRef.of(document)
    return uri.startsWith(this.folder) || this.#isInIncludePath(uri)
  }

  /**
   * Whether the document matches the exclude patterns of the project.
   */
  excludes(document: DocOrUri | DocumentRef): boolean {
    return this.#exclude?.(DocumentRef.of(document).path) ?? false
  }

  /**
   * Whether the document is part of the model of the project:
   * - it is in the folder, but not in a nested project, or it is in an include path,
   * - and it is not excluded.
   *
   * The default project has no folder of its own: it includes what no project has in its folder or include paths.
   */
  includes(document: DocOrUri | DocumentRef): boolean {
    const ref = DocumentRef.of(document)
    const uri = ref.uri
    if (isLikeC4Builtin(uri)) {
      return false
    }
    const { nested, claimed, workspaceExclude } = this.#around
    const inProject = this.isDefault
      ? !claimed?.some(folder => uri.startsWith(folder))
      : this.#isInIncludePath(uri)
        || (uri.startsWith(this.folder) && !nested.some(folder => uri.startsWith(folder)))
    if (!inProject) {
      return false
    }
    const path = ref.path
    if (workspaceExclude?.(path)) {
      return false
    }
    return !(this.#exclude?.(path) ?? false)
  }

  /**
   * Documents the project includes, sorted by URI.
   */
  get documents(): ReadonlyArray<LikeC4LangiumDocument> {
    return this.#host.documentsOf(this)
  }

  /**
   * Elements of the model of the project.
   * Read it again after the documents change, it is not kept up to date.
   */
  get elements(): ProjectElements {
    return this.#host.elementsOf(this)
  }

  /**
   * Elements of the deployment model of the project: deployment nodes and deployed instances.
   * Read it again after the documents change, it is not kept up to date.
   */
  get deployments(): ProjectElements {
    return this.#host.deploymentsOf(this)
  }

  /**
   * What other projects can import from this project: its root elements, their descendants come with them.
   */
  get exports(): Stream<AstNodeDescriptionWithFqn> {
    return this.elements.roots()
  }

  /**
   * The project that the name stands for in `import … from 'name'` of this project:
   * - if the name is in `dependencies` of the config, the project at the folder of the entry
   *   (undefined when there is no project there, the name is not looked up elsewhere),
   * - otherwise the project of the workspace with this id.
   *
   * Follows the projects as they are now, also when asked from a replaced project.
   */
  dependency(name: string): Project | undefined {
    return this.#host.dependencyOf(this, name)
  }

  /**
   * Whether an instance created from the given arguments would answer the same.
   */
  isUpToDate(source: ProjectSource, around: ProjectSurroundings): boolean {
    return this.#source === source
      && this.#around.workspaceExclude === around.workspaceExclude
      && sameFolders(this.#around.nested, around.nested)
      && sameFolders(this.#around.claimed, around.claimed)
  }

  #isInIncludePath(uri: NormalizedUri): boolean {
    return this.includePaths?.some(includePath => uri.startsWith(includePath.folder)) ?? false
  }
}

function sameFolders(
  a: ReadonlyArray<ProjectFolder> | undefined,
  b: ReadonlyArray<ProjectFolder> | undefined,
): boolean {
  if (a === b) {
    return true
  }
  return !!a && !!b && a.length === b.length && a.every((folder, i) => folder === b[i])
}

/**
 * The matcher for the exclude patterns of the config, anchored to the folder and the include paths.
 */
function buildExcludeMatcher(project: Project): PathMatcher | undefined {
  const exclude = project.config.exclude
  if (isNullish(exclude)) {
    return DefaultExclude.matches
  }
  if (!hasAtLeast(exclude, 1)) {
    return undefined
  }
  try {
    const roots = [project.folderUri, ...map(project.includePaths ?? [], includePath => includePath.uri)]
    const patterns = roots.flatMap(root =>
      map(exclude, p => {
        if (!isRelative(p) && !p.startsWith('**')) {
          p = joinURL('**', p)
        }
        return cleanDoubleSlashes(joinRelativeURL(uriPathForMatcher(root), p))
      })
    )
    return picomatch(patterns, {
      contains: true,
      dot: true,
    })
  } catch (error) {
    logger.warn('Failed to read exclude patterns of project {projectId}, nothing is excluded', {
      projectId: project.id,
      error,
    })
    return undefined
  }
}

/**
 * The hash of what a project is registered with. The same hash means nothing has to be rebuilt.
 */
export function computeProjectHash(
  project: Pick<Project, 'id' | 'config' | 'includeConfig' | 'folder' | 'configUri'>,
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
