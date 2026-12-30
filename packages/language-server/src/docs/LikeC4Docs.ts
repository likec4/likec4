import type { DocRef, DocSummary, ProjectDocs, ProjectDocsContent } from '@likec4/core/types'
import type { MarkdownRef } from '@likec4/core/utils'
import type { LikeC4Services } from '../module'
import type { ProjectData } from '../workspace/ProjectsManager'
import type { ParsedDoc } from './parseDoc'
import { type Fqn, type ProjectId, type ViewId, DocId } from '@likec4/core/types'
import { compareNaturalHierarchically, extractHeading } from '@likec4/core/utils'
import { Disposable, Emitter, URI, UriUtils } from 'langium'
import { basename, extname } from 'pathe'
import picomatch from 'picomatch'
import { unique } from 'remeda'
import { withTrailingSlash } from 'ufo'
import { type FileEvent, FileChangeType } from 'vscode-languageserver-protocol'
import { logger as rootLogger } from '../logger'
import { ADisposable } from '../utils'
import { parseDoc } from './parseDoc'

const logger = rootLogger.getChild('docs')

const EXTENSION = '.md'

interface DocFile extends ParsedDoc {
  readonly id: DocId
}

interface CachedDocs {
  /**
   * Hash of the project the files were read for
   */
  readonly projectHash: string
  readonly files: Promise<ReadonlyArray<DocFile>>
}

/**
 * Path of the file relative to the project folder, `null` if the file is not inside
 */
function pathInProject(project: ProjectData, uri: URI): string | null {
  const folder = withTrailingSlash(project.folderUri.path)
  return uri.path.startsWith(folder) ? uri.path.slice(folder.length) : null
}

function matcherOf(project: ProjectData): ((path: string) => boolean) | null {
  const include = project.config.docs?.include ?? []
  if (include.length === 0) {
    return null
  }
  const matches = picomatch(include)
  return path => extname(path) === EXTENSION && matches(path)
}

/**
 * Folders to search in, so that the whole project is not crawled for the files of one folder
 */
function foldersOf(project: ProjectData): URI[] {
  const bases = unique((project.config.docs?.include ?? []).map(pattern => {
    const { base, glob } = picomatch.scan(pattern)
    // A pattern without a glob is a file
    const folder = glob === '' ? base.split('/').slice(0, -1).join('/') : base
    return folder === '.' ? '' : folder
  }))
  return bases
    .filter(base => !bases.some(other => other !== base && (other === '' || base.startsWith(other + '/'))))
    .map(base => base === '' ? project.folderUri : UriUtils.joinPath(project.folderUri, base))
}

/**
 * Markdown docs of the projects (`docs` of the project config): their titles, their links to the model
 * and which docs mention an element or a view.
 *
 * The files are not Langium documents. They are read on the first request and kept until they change on disk,
 * their links are resolved against the current model on every request.
 */
export class LikeC4Docs extends ADisposable {
  readonly #cache = new Map<ProjectId, CachedDocs>()
  readonly #updateEmitter = new Emitter<ProjectId>()

  constructor(private services: LikeC4Services) {
    super()
    const { workspace, lsp } = services.shared
    this.onDispose(
      Disposable.create(() => this.#cache.clear()),
      this.#updateEmitter,
      workspace.WorkspaceManager.onForceCleanCache(() => this.#cache.clear()),
      // A new project takes the files in its folder from the project around it
      workspace.ProjectsManager.onProjectsUpdate(() => this.#cache.clear()),
      lsp.DocumentUpdateHandler.onWatchedFilesChangeBy(
        // An editor sends one event for a folder that is moved or deleted, and not for the files inside
        ({ uri }) => ['', EXTENSION].includes(extname(URI.parse(uri).path)),
        changes => this.onFilesChange(changes),
      ),
    )
  }

  /**
   * Subscribes to changes of the files. A change of the model does not notify, see `ModelBuilder.onModelParsed`
   */
  get onDocsUpdate() {
    return this.#updateEmitter.event
  }

  /**
   * Docs of the project with their links to the model, and what they mention.
   */
  async list(projectId?: ProjectId): Promise<ProjectDocs> {
    const project = this.services.shared.workspace.ProjectsManager.ensureProject(projectId)
    const files = await this.files(project)
    if (files.length === 0) {
      return { docs: [], mentions: { elements: {}, views: {} } }
    }
    const model = await this.services.likec4.ModelBuilder.computeModel(project.id)

    const resolve = ({ kind, target, label, range }: MarkdownRef): DocRef[] => {
      switch (true) {
        case kind === 'element' && !!model.findElement(target):
          return [{ kind, target: target as Fqn, label, range }]
        case kind === 'view' && !!model.findView(target):
          return [{ kind, target: target as ViewId, label, range }]
        default:
          return []
      }
    }

    // Maps, because an element may be named as a property of `Object.prototype`
    const elements = new Map<Fqn, Set<DocId>>()
    const views = new Map<ViewId, Set<DocId>>()
    const mention = <K>(mentions: Map<K, Set<DocId>>, key: K, id: DocId) => {
      const docs = mentions.get(key)
      if (docs) {
        docs.add(id)
      } else {
        mentions.set(key, new Set([id]))
      }
    }

    const docs = files.map((file): DocSummary => {
      const refs = file.refs.flatMap(resolve)
      for (const ref of refs) {
        if (ref.kind === 'element') {
          mention(elements, ref.target, file.id)
        } else {
          mention(views, ref.target, file.id)
        }
      }
      return {
        id: file.id,
        title: file.title ?? extractHeading(file.md, model.resolveMarkdownRef) ?? basename(file.id, EXTENSION),
        refs,
      }
    })

    return {
      docs,
      mentions: {
        elements: Object.fromEntries([...elements].map(([key, ids]) => [key, [...ids]])),
        views: Object.fromEntries([...views].map(([key, ids]) => [key, [...ids]])),
      },
    }
  }

  /**
   * Markdown texts of the docs, without the front matter.
   */
  async content(projectId?: ProjectId): Promise<ProjectDocsContent> {
    const project = this.services.shared.workspace.ProjectsManager.ensureProject(projectId)
    const files = await this.files(project)
    return Object.fromEntries(files.map(({ id, md }) => [id, md]))
  }

  protected files(project: ProjectData): Promise<ReadonlyArray<DocFile>> {
    const cached = this.#cache.get(project.id)
    if (cached?.projectHash === project.hash) {
      return cached.files
    }
    const files = this.readFiles(project)
    this.#cache.set(project.id, { projectHash: project.hash, files })
    return files
  }

  protected async readFiles(project: ProjectData): Promise<ReadonlyArray<DocFile>> {
    const matches = matcherOf(project)
    if (!matches) {
      return []
    }
    const { FileSystemProvider: fs, ProjectsManager } = this.services.shared.workspace
    const found = await Promise.all(
      foldersOf(project).map(folder => fs.scanDirectory(folder, path => extname(path) === EXTENSION)),
    )
    const files = found.flat().flatMap(({ uri }) => {
      const path = pathInProject(project, uri)
      return path !== null && matches(path) && ProjectsManager.isIncluded(project.id, uri)
        ? [{ id: DocId(path), uri }]
        : []
    })
    logger.debug`project ${project.id}: ${files.length} docs`

    const byPath = compareNaturalHierarchically('/')
    return await Promise.all(
      files
        .sort((a, b) => byPath(a.id, b.id))
        .map(async ({ id, uri }) => ({ id, ...parseDoc(await fs.readFile(uri)) })),
    )
  }

  protected onFilesChange(changes: ReadonlyArray<FileEvent>): void {
    const { ProjectsManager } = this.services.shared.workspace
    for (const projectId of ProjectsManager.all) {
      const project = ProjectsManager.getProject(projectId)
      const matches = matcherOf(project)
      if (!matches) {
        continue
      }
      const isAffected = changes.some(change => {
        const uri = URI.parse(change.uri)
        const path = pathInProject(project, uri)
        if (path === null || !ProjectsManager.isIncluded(projectId, uri)) {
          return false
        }
        // Without an extension it is a folder. The content of a file without one is not a doc
        return extname(path) === '' ? change.type !== FileChangeType.Changed : matches(path)
      })
      if (isAffected) {
        this.#cache.delete(projectId)
        this.#updateEmitter.fire(projectId)
      }
    }
  }
}
