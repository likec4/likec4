// Markdown dynamic views experiment (`*.c4.md`), see ../markdown-views/SPEC.md
import type { ProjectId } from '@likec4/core'
import type { ParsedAstDynamicView } from '../ast'
import type {
  MarkdownViewDiagnostic,
  MarkdownViewDiagnosticSeverity,
  MarkdownViewDocument,
  MarkdownViewResolver,
} from '../markdown-views'
import type { LikeC4Services, LikeC4SharedServices } from '../module'
import { stringHash } from '@likec4/core/utils'
import { delay } from '@likec4/core/utils'
import { loggable } from '@likec4/log'
import { Disposable, DocumentState, URI } from 'langium'
import { withTrailingSlash } from 'ufo'
import { TextDocument } from 'vscode-languageserver-textdocument'
import { type Diagnostic, DiagnosticSeverity } from 'vscode-languageserver-types'
import { logger as rootLogger } from '../logger'
import { isMarkdownViewFile, parseMarkdownView, validateMarkdownView } from '../markdown-views'
import { ADisposable, compareByUri } from '../utils'
import { createMarkdownViewResolver } from './resolver'

const logger = rootLogger.getChild('markdown-views')

/**
 * Markdown view document (`*.c4.md`) kept by {@link LikeC4MarkdownViews}
 */
export interface MarkdownViewSource {
  readonly uri: URI
  readonly text: string
  /**
   * Hash of the URI and the text, used by the model builder caches
   */
  readonly hash: string
  /**
   * Syntax-level result of the parser
   */
  readonly parsed: MarkdownViewDocument
  /**
   * Used to convert offsets to positions
   */
  readonly textDocument: TextDocument
}

export interface MarkdownViewsChangeEvent {
  /**
   * Projects that include the changed or deleted documents
   */
  readonly projects: ReadonlyArray<ProjectId>
  readonly changed: ReadonlyArray<URI>
  readonly deleted: ReadonlyArray<URI>
}

export type MarkdownViewsChangeListener = (event: MarkdownViewsChangeEvent) => void

type UriLike = URI | string

function toUri(uri: UriLike): URI {
  return typeof uri === 'string' ? URI.parse(uri) : uri
}

const toSeverity: Record<MarkdownViewDiagnosticSeverity, DiagnosticSeverity> = {
  error: DiagnosticSeverity.Error,
  warning: DiagnosticSeverity.Warning,
  info: DiagnosticSeverity.Information,
}

function isLikeC4Services(services: object): services is LikeC4Services {
  return 'likec4' in services
}

/**
 * Returns {@link LikeC4MarkdownViews} from shared services
 * (the shared services, like the document update handler or the workspace manager, are created before the language services)
 */
export function markdownViewsOf(shared: LikeC4SharedServices): LikeC4MarkdownViews | undefined {
  return shared.ServiceRegistry.all.find(isLikeC4Services)?.likec4.MarkdownViews
}

/**
 * Converts the view of a Markdown document to the parsed view of the DSL
 */
export function toParsedAstView(source: MarkdownViewSource): ParsedAstDynamicView | null {
  const view = source.parsed.view
  if (!view) {
    return null
  }
  return {
    ...view,
    astPath: '',
  }
}

/**
 * Keeps the Markdown dynamic views (`*.c4.md`, experiment).
 *
 * These files are not Langium documents (Langium has no services for them).
 * All the places where files enter the language server (workspace scan, watchers, open editors, sources)
 * route them here. The model builder merges their views into the model of the projects that include them
 * (see {@link documents}), and is notified by {@link onDidChange}.
 *
 * Diagnostics (syntax and semantic) are published when the model of the owner project is parsed.
 */
export class LikeC4MarkdownViews extends ADisposable {
  readonly #docs = new Map<string, MarkdownViewSource>()
  readonly #listeners = [] as MarkdownViewsChangeListener[]
  readonly #diagnostics = new Map<string, Diagnostic[]>()

  #pendingValidation = new Set<ProjectId>()
  #validation: Promise<void> | null = null
  #initialized = false

  constructor(protected services: LikeC4Services) {
    super()
    this.onDispose(
      Disposable.create(() => {
        this.#listeners.length = 0
        this.#docs.clear()
        this.#pendingValidation.clear()
      }),
    )
  }

  /**
   * Subscribes to the model updates.
   * Lazily, on the first document: the model builder depends on this service (no cycles in constructors)
   */
  private ensureInitialized(): void {
    if (this.#initialized || this.isDisposed) {
      return
    }
    this.#initialized = true
    this.onDispose(
      this.services.likec4.ModelBuilder.onModelParsed(projectId => {
        this.scheduleValidation(projectId)
      }),
      this.services.shared.workspace.ProjectsManager.onProjectsUpdate(() => {
        for (const projectId of this.services.shared.workspace.ProjectsManager.all) {
          this.scheduleValidation(projectId)
        }
      }),
    )
  }

  private get projects() {
    return this.services.shared.workspace.ProjectsManager
  }

  /**
   * True if the path/uri is a Markdown view file (`*.c4.md`)
   */
  isMarkdownViewFile(uri: UriLike): boolean {
    return isMarkdownViewFile(typeof uri === 'string' ? uri : uri.path)
  }

  has(uri: UriLike): boolean {
    return this.#docs.has(toUri(uri).toString())
  }

  get(uri: UriLike): MarkdownViewSource | undefined {
    return this.#docs.get(toUri(uri).toString())
  }

  /**
   * All documents (excluded ones too), sorted by URI
   */
  get all(): MarkdownViewSource[] {
    return [...this.#docs.values()].sort((a, b) => compareByUri(a, b))
  }

  /**
   * Documents included by the project (same rules as for DSL documents), sorted by URI
   */
  documents(projectId: ProjectId): MarkdownViewSource[] {
    return this.all.filter(doc => this.projects.isIncluded(projectId, doc.uri))
  }

  /**
   * Last published diagnostics of the document
   */
  diagnostics(uri: UriLike): Diagnostic[] {
    return this.#diagnostics.get(toUri(uri).toString()) ?? []
  }

  /**
   * Parses the document (syntax only)
   */
  parse(text: string, uri: string): MarkdownViewDocument {
    return parseMarkdownView(text, uri)
  }

  /**
   * Semantic validation of the parsed document against the model
   */
  validateDocument(doc: MarkdownViewDocument, resolver: MarkdownViewResolver): MarkdownViewDiagnostic[] {
    return validateMarkdownView(doc, resolver)
  }

  /**
   * Adds or updates the document with the given text (e.g. from an open editor or from sources).
   * Does nothing if the text did not change.
   */
  upsert(uri: UriLike, text: string): MarkdownViewSource {
    const [source, changed] = this.set(toUri(uri), text)
    if (changed) {
      this.emit([source.uri], [])
    }
    return source
  }

  /**
   * Reads the documents from the file system and adds/updates them.
   * The text of an open editor is used instead of the file (it is the source of truth while open).
   */
  async load(uris: ReadonlyArray<URI>): Promise<void> {
    const changed = [] as URI[]
    for (const uri of uris) {
      if (!this.isMarkdownViewFile(uri)) {
        continue
      }
      const text = this.openedText(uri) ?? await this.readFile(uri)
      if (text === null) {
        continue
      }
      const [source, isChanged] = this.set(uri, text)
      if (isChanged) {
        changed.push(source.uri)
      }
    }
    if (changed.length > 0) {
      this.emit(changed, [])
    }
  }

  /**
   * Scans the folder and loads the Markdown views found in it
   */
  async loadFolder(folder: URI): Promise<void> {
    try {
      const entries = await this.services.shared.workspace.FileSystemProvider.readDirectory(folder, {
        recursive: true,
      })
      await this.load(entries.filter(e => this.isMarkdownViewFile(e.uri)).map(e => e.uri))
    } catch (error) {
      logger.warn(`Failed to load markdown views from ${folder.toString()}`, { error })
    }
  }

  /**
   * Called when the document is closed in the editor: the file system becomes the source of truth again
   */
  async reloadFromFileSystem(uri: URI): Promise<void> {
    const text = await this.readFile(uri)
    if (text === null) {
      this.remove([uri])
      return
    }
    const [source, changed] = this.set(uri, text)
    if (changed) {
      this.emit([source.uri], [])
    }
  }

  /**
   * Removes the documents, or the documents inside the given folders.
   * Clears their diagnostics.
   */
  remove(uris: ReadonlyArray<UriLike>): void {
    const deleted = [] as URI[]
    for (const uri of uris.map(toUri)) {
      const key = uri.toString()
      const prefix = withTrailingSlash(key)
      for (const [docKey, doc] of this.#docs) {
        if (docKey === key || docKey.startsWith(prefix)) {
          deleted.push(doc.uri)
        }
      }
    }
    if (deleted.length === 0) {
      return
    }
    // Projects are determined before the documents are removed (ownership is path-based anyway)
    this.emit([], deleted, () => {
      for (const uri of deleted) {
        this.#docs.delete(uri.toString())
        this.publish(uri, [])
      }
    })
  }

  /**
   * Called when Markdown documents change (added, updated or removed)
   */
  onDidChange(listener: MarkdownViewsChangeListener): Disposable {
    this.#listeners.push(listener)
    return Disposable.create(() => {
      const index = this.#listeners.indexOf(listener)
      if (index >= 0) {
        this.#listeners.splice(index, 1)
      }
    })
  }

  /**
   * Validates documents of the project (against its parsed model) and publishes diagnostics.
   * Resolves when the validation is completed.
   */
  async validate(projectId?: ProjectId): Promise<void> {
    if (projectId) {
      this.scheduleValidation(projectId)
    } else {
      for (const id of this.projects.all) {
        this.scheduleValidation(id)
      }
    }
    while (this.#validation) {
      await this.#validation
    }
  }

  private scheduleValidation(projectId: ProjectId): void {
    if (this.isDisposed || this.#docs.size === 0) {
      return
    }
    this.#pendingValidation.add(projectId)
    if (!this.#validation) {
      this.#scheduleDrain()
    }
  }

  #scheduleDrain(): void {
    this.#validation = this.drainValidation().finally(() => {
      this.#validation = null
      // Scheduled after the loop has completed
      if (this.#pendingValidation.size > 0 && !this.isDisposed) {
        this.#scheduleDrain()
      }
    })
  }

  private async drainValidation(): Promise<void> {
    // Let the current batch of updates complete
    await Promise.resolve()
    const documentBuilder = this.services.shared.workspace.DocumentBuilder
    let waited = 0
    while (this.#pendingValidation.size > 0 && !this.isDisposed) {
      // A build is in progress: the model is parsed when documents are linked.
      // Polling instead of `DocumentBuilder.waitUntil(Linked)`: the latter never resolves if the build
      // does not process any document at the Linked phase (e.g. only re-validates documents).
      if (documentBuilder.currentPhase < DocumentState.Linked) {
        // Give up after ~2s (e.g. the build was cancelled):
        // the next completed build notifies the model listeners, and that schedules the validation again
        if (++waited > 40) {
          this.#pendingValidation.clear()
          return
        }
        await delay(50)
        continue
      }
      const [projectId] = this.#pendingValidation
      this.#pendingValidation.delete(projectId!)
      try {
        await this.validateProject(projectId!)
      } catch (error) {
        logger.warn(`Failed to validate markdown views of project ${projectId}`, { error })
      }
    }
  }

  private async validateProject(projectId: ProjectId): Promise<void> {
    const docs = this.all.filter(doc => !this.projects.isExcluded(doc.uri))
      .filter(doc => this.projects.ownerProjectId(doc.uri) === projectId)
    if (docs.length === 0) {
      return
    }
    const model = await this.services.likec4.ModelBuilder.parseModel(projectId)
    for (const doc of docs) {
      // The document has changed (or removed) while the model was parsed, a new validation is scheduled
      if (this.#docs.get(doc.uri.toString()) !== doc) {
        continue
      }
      let semantic = [] as MarkdownViewDiagnostic[]
      if (model) {
        try {
          semantic = this.validateDocument(doc.parsed, createMarkdownViewResolver(model, doc.uri.toString()))
        } catch (error) {
          logger.warn(`Failed to validate ${doc.uri.toString()}`, { error: loggable(error) })
        }
      }
      this.publish(
        doc.uri,
        [...doc.parsed.diagnostics, ...semantic].map(d => this.toDiagnostic(doc.textDocument, d)),
      )
    }
  }

  private toDiagnostic(textDocument: TextDocument, d: MarkdownViewDiagnostic): Diagnostic {
    return {
      range: {
        start: textDocument.positionAt(d.range.start),
        end: textDocument.positionAt(d.range.end),
      },
      severity: toSeverity[d.severity],
      message: d.message,
      source: 'likec4',
      ...(d.code && { code: d.code }),
    }
  }

  private publish(uri: URI, diagnostics: Diagnostic[]): void {
    const key = uri.toString()
    if (diagnostics.length === 0) {
      // Nothing to clear
      if (!this.#diagnostics.has(key)) {
        return
      }
      this.#diagnostics.delete(key)
    } else {
      this.#diagnostics.set(key, diagnostics)
    }
    this.services.shared.lsp.Connection?.sendDiagnostics({ uri: key, diagnostics }).catch(error => {
      logger.warn(`Failed to send diagnostics for ${key}`, { error })
    })
  }

  /**
   * Returns the source and whether it changed
   */
  private set(uri: URI, text: string): [MarkdownViewSource, boolean] {
    const key = uri.toString()
    const existing = this.#docs.get(key)
    if (existing && existing.text === text) {
      return [existing, false]
    }
    this.ensureInitialized()
    let parsed: MarkdownViewDocument
    try {
      parsed = this.parse(text, key)
    } catch (error) {
      // The parser never throws, but be safe
      logger.warn(`Failed to parse ${key}`, { error: loggable(error) })
      parsed = { uri: key, view: null, idRange: { start: 0, end: 0 }, diagnostics: [], refs: [], steps: [] }
    }
    const source: MarkdownViewSource = {
      uri,
      text,
      hash: stringHash(key + '\n' + text),
      parsed,
      textDocument: TextDocument.create(key, 'markdown', 0, text),
    }
    this.#docs.set(key, source)
    return [source, true]
  }

  private openedText(uri: URI): string | null {
    return this.services.shared.workspace.TextDocuments?.get(uri.toString())?.getText() ?? null
  }

  private async readFile(uri: URI): Promise<string | null> {
    try {
      return await this.services.shared.workspace.FileSystemProvider.readFile(uri)
    } catch (error) {
      logger.debug(`Failed to read ${uri.toString()}`, { error })
      return null
    }
  }

  private emit(changed: URI[], deleted: URI[], beforeNotify?: () => void): void {
    const pm = this.projects
    const projects = new Set<ProjectId>()
    for (const uri of [...changed, ...deleted]) {
      for (const projectId of pm.all) {
        if (pm.isIncluded(projectId, uri)) {
          projects.add(projectId)
        }
      }
    }
    beforeNotify?.()
    if (projects.size === 0) {
      return
    }
    logger.debug`changed ${changed.length}, deleted ${deleted.length} (projects: ${[...projects].join(', ')})`
    const event: MarkdownViewsChangeEvent = { projects: [...projects], changed, deleted }
    for (const listener of this.#listeners.slice()) {
      try {
        listener(event)
      } catch (error) {
        logger.warn(loggable(error))
      }
    }
  }
}
