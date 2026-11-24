import type { LikeC4ProjectConfig } from '@likec4/config'
import type { CancellationToken } from 'vscode-jsonrpc'
import type { Diagnostic, FormattingOptions, Range } from 'vscode-languageserver-types'
import type { LikeC4ModelBuilder } from './model'
import type { LikeC4ModelChanges } from './model-change/ModelChanges'
import type { LikeC4ModelDiffs, LikeC4RemovalImpact } from './model-diff'
import type { LikeC4Services } from './module'
import type { Locate } from './protocol'
import type { LikeC4Views } from './views/LikeC4Views'
import {
  type LayoutedView,
  type NonEmptyArray,
  type ProjectId,
  type UnknownComputed,
  type UnknownLayouted,
  nonexhaustive,
} from '@likec4/core'
import { type ComputedProjectsView, type LayoutedProjectsView, computeProjectsView } from '@likec4/core/compute-view'
import { LikeC4Model } from '@likec4/core/model'
import { loggable } from '@likec4/log'
import { TextDocument, URI } from 'langium'
import { filter, flatMap, hasAtLeast, indexBy, map, pipe, prop } from 'remeda'
import { DiagnosticSeverity } from 'vscode-languageserver-types'
import { type LikeC4LangiumDocument, isLikeC4LangiumDocument } from './ast'
import { logger as mainLogger } from './logger'
import { selectProjectsOverview } from './projects-overview/selectProjectsOverview'
import { type LikeC4WorkspaceManager, ProjectsManager } from './workspace'

const logger = mainLogger.getChild('LanguageServices')

export interface LikeC4ProjectData {
  readonly id: ProjectId
  /**
   * Absolute path to project folder
   */
  readonly folder: URI
  /**
   * Relative path from workspace to project folder
   */
  readonly path: string
  /**
   * Project title
   */
  readonly title: string
  readonly documents: ReadonlyArray<URI>
  readonly config: Readonly<LikeC4ProjectConfig>
}

export interface LikeC4LanguageServices {
  readonly views: LikeC4Views
  readonly builder: LikeC4ModelBuilder
  readonly workspaceUri: URI
  readonly workspacePath: string
  readonly projectsManager: ProjectsManager
  readonly editor: LikeC4ModelChanges
  /**
   * Model diffs: list diffs and compare views
   */
  readonly modelDiffs: LikeC4ModelDiffs
  /**
   * Safe delete dry run: what removing an element takes with it
   */
  readonly removalImpact: LikeC4RemovalImpact

  /**
   * Returns all projects with relevant documents
   */
  projects(): NonEmptyArray<LikeC4ProjectData>

  /**
   * Returns project by ID, returns default project if no ID is specified
   */
  project(projectId?: ProjectId): LikeC4ProjectData

  /**
   * Computes and layouts projects overview - a special diagram
   * that shows all projects and their relationships
  }>

  /**
   * Returns project by ID, returns default project if no ID is specified
   */
  project(projectId?: ProjectId): LikeC4ProjectData

  /**
   * Computes and layouts projects overview - a special diagram
   * that shows all projects and their relationships
   */
  projectsOverview(cancelToken?: CancellationToken): Promise<LayoutedProjectsView>

  /**
   * Returns the Graphviz DOT source of the projects overview
   */
  projectsOverviewDot(cancelToken?: CancellationToken): Promise<string>

  /**
   * Returns {@link LikeC4Model} of the specified project, with computed views {@link ComputedView}
   * Not ready for rendering, but enough to traverse model. Much faster than {@link layoutedModel}
   *
   * If no {@link project} is specified, returns for default project
   */
  computedModel(project?: ProjectId | undefined, cancelToken?: CancellationToken): Promise<LikeC4Model<UnknownComputed>>

  /**
   * Returns {@link LikeC4Model} of the specified project, with layouted views {@link LayoutedView}.
   * This is the primary way to get a model ready for rendering.
   *
   * Manual layouts are **not applied** to the model data:
   * - `$data.views` always contains the latest auto-layouted views (Graphviz)
   * - `$data.manualLayouts` contains manual layout snapshots (from `.likec4/*.likec4.snap`) as is
   *
   * Manual layouts are applied by the view model, on access:
   * - `model.view(id).$layouted` - view with manual layout applied (if any), use it for rendering
   * - `model.view(id).$view` - latest auto-layouted view, with drifts from manual layout (if any)
   * - `model.view(id).$manual` - view with manual layout applied, or `null` if there is no manual layout
   *
   * Keeping them separate allows consumers to switch between auto and manual layouts and to detect layout drifts.
   * It also means that serialized `$data` (e.g. inlined into a bundle) is enough:
   * manual layouts are applied again after `LikeC4Model.create($data)`.
   * Do not read positions from `$data.views` directly, these are auto-layouted.
   *
   * If no {@link project} is specified, returns for default project
   *
   * @example
   * ```ts
   * const model = await languageServices.layoutedModel()
   * const view = model.view('index').$layouted // ready for rendering, with manual layout applied
   * ```
   */
  layoutedModel(project?: ProjectId | undefined, cancelToken?: CancellationToken): Promise<LikeC4Model<UnknownLayouted>>

  /**
   * Returns diagrams (i.e. layouted views {@link LayoutedView}) for the specified project,
   * with manual layouts applied (if any).
   *
   * Equivalent to `[...layoutedModel.views()].map(v => v.$layouted)`,
   * but loses the auto-layouted version of views and the model itself.
   *
   * If no {@link project} is specified, returns diagrams for default project
   *
   * @deprecated Use {@link layoutedModel} and `$layouted` of its views instead:
   * ```ts
   * const model = await languageServices.layoutedModel(project)
   * const diagrams = [...model.views()].map(v => v.$layouted)
   * ```
   */
  diagrams(project?: ProjectId | undefined, cancelToken?: CancellationToken): Promise<LayoutedView[]>

  getErrors(): Array<{
    message: string
    line: number
    range: Range
    sourceFsPath: string
  }>

  /**
   * Returns the location of the specified element, relation, view or deployment element
   */
  locate(params: Locate.Params): Locate.Res

  /**
   * Returns the current in-memory text of a document, or `undefined` if the document is not known.
   */
  documentText(uri: string): string | undefined

  /**
   * Formats documents and returns a map of document URI → formatted source text.
   *
   * Target selection uses union semantics:
   * - No options: formats all documents across all projects
   * - `projectIds`: includes all documents from those projects
   * - `documentUris`: includes specific documents
   * - Both: formats the union (deduplicated)
   */
  format(options?: FormatOptions): Promise<Map<string, string>>

  dispose(): Promise<void>
}

/**
 * Options for {@link LikeC4LanguageServices.format}.
 *
 * Target selection uses union semantics:
 * - Omit both `projectIds` and `documentUris` to format **all** documents.
 * - Provide `projectIds` to include all documents from those projects.
 * - Provide `documentUris` to include specific documents.
 * - Provide both to format the **union** of project documents and specified documents.
 */
export interface FormatOptions {
  /** Include all documents from these projects. */
  projectIds?: ReadonlyArray<ProjectId>
  /** Include these specific documents (by URI string). */
  documentUris?: ReadonlyArray<string>
  /** Size of a tab in spaces (default: 2). */
  tabSize?: number
  /** Prefer spaces over tabs (default: true). */
  insertSpaces?: boolean
  /** Trim trailing whitespace on a line. */
  trimTrailingWhitespace?: boolean
  /** Insert a newline character at the end of the file if one does not exist. */
  insertFinalNewline?: boolean
  /** Trim all newlines after the final newline at the end of the file. */
  trimFinalNewlines?: boolean
}

const isErrorDiagnostic = (d: Diagnostic) => d.severity === DiagnosticSeverity.Error

/**
 * Public Language Services
 */
export class DefaultLikeC4LanguageServices implements LikeC4LanguageServices {
  public readonly builder: LikeC4ModelBuilder
  public readonly editor: LikeC4ModelChanges
  public readonly projectsManager: ProjectsManager
  public readonly workspaceManager: LikeC4WorkspaceManager

  constructor(private services: LikeC4Services) {
    this.builder = services.likec4.ModelBuilder
    this.projectsManager = services.shared.workspace.ProjectsManager
    this.workspaceManager = services.shared.workspace.WorkspaceManager
    this.editor = services.likec4.ModelChanges
  }

  get views(): LikeC4Views {
    return this.services.likec4.Views
  }

  get modelDiffs(): LikeC4ModelDiffs {
    return this.services.likec4.ModelDiffs
  }

  get removalImpact(): LikeC4RemovalImpact {
    return this.services.likec4.RemovalImpact
  }

  get workspaceUri(): URI {
    try {
      return this.workspaceManager.workspaceUri
    } catch (error) {
      logger.warn('Failed to get workspace URI, using default folder', { error })
      return URI.file('/')
      // ignore - workspace not initialized
    }
  }

  get workspacePath(): string {
    return this.workspaceUri.fsPath
  }

  /**
   * Returns projects that have documents, own or included, default project first.
   * Falls back to the default project if there are no documents.
   */
  projects(): NonEmptyArray<LikeC4ProjectData> {
    const projectsManager = this.services.shared.workspace.ProjectsManager
    const langiumDocuments = this.services.shared.workspace.LangiumDocuments
    // Documents grouped by owner project
    const ownedDocuments = langiumDocuments.groupedByProject()
    // Lazily evaluated, only needed for projects with include paths
    let userDocuments: LikeC4LangiumDocument[] | undefined

    const projectsWithDocs = [] as LikeC4ProjectData[]
    for (const id of projectsManager.all) {
      const { folderUri, config, includePaths } = projectsManager.getProject(id)
      let docs: ReadonlyArray<LikeC4LangiumDocument>
      if (includePaths) {
        // Included documents are owned by another project,
        // check each document without re-assigning its project
        userDocuments ??= langiumDocuments.userDocuments.toArray()
        docs = userDocuments.filter(doc => projectsManager.isIncluded(id, doc))
      } else {
        docs = ownedDocuments[id] ?? []
      }
      if (docs.length === 0) {
        continue
      }
      projectsWithDocs.push({
        id,
        folder: folderUri,
        path: this.workspaceManager.relativePath(folderUri),
        title: config.title ?? config.name,
        documents: map(docs, prop('uri')),
        config,
      })
    }
    if (hasAtLeast(projectsWithDocs, 1)) {
      return projectsWithDocs
    }
    const { id, folderUri, config } = projectsManager.default
    return [{
      id,
      folder: folderUri,
      path: this.workspaceManager.relativePath(folderUri),
      title: config.title ?? config.name,
      documents: [],
      config,
    }]
  }

  project(projectId?: ProjectId): LikeC4ProjectData {
    const { id, folderUri, config } = this.projectsManager.ensureProject(projectId)
    const documents = map(
      this.services.shared.workspace.LangiumDocuments.projectDocuments(id).toArray(),
      prop('uri'),
    )
    return {
      id,
      folder: folderUri,
      path: this.workspaceManager.relativePath(folderUri),
      title: config.title ?? config.name,
      documents,
      config,
    }
  }

  async diagrams(
    project?: ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<LayoutedView<UnknownLayouted>[]> {
    const projectId = this.projectsManager.ensureProjectId(project)
    return await this.views.diagrams(projectId, cancelToken)
  }

  async computedModel(
    project?: ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<LikeC4Model<UnknownComputed>> {
    const projectId = this.projectsManager.ensureProjectId(project)
    return await this.builder.computeModel(projectId, cancelToken)
  }

  async layoutedModel(
    project?: ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<LikeC4Model<UnknownLayouted>> {
    const projectId = this.projectsManager.ensureProjectId(project)
    const model = await this.builder.computeModel(projectId, cancelToken)
    if (!model) {
      throw new Error('Failed to compute model, empty project?')
    }
    const layouted = await this.views.layoutAllViews(projectId, cancelToken)
    return LikeC4Model.create({
      ...model.$data,
      _stage: 'layouted' as const,
      views: pipe(
        layouted,
        map(prop('diagram')),
        indexBy(prop('id')),
      ),
    })
  }

  async projectsOverview(cancelToken?: CancellationToken): Promise<LayoutedProjectsView> {
    return await this.views.layouter.layoutProjectsView(await this.computeProjectsOverview(cancelToken))
  }

  async projectsOverviewDot(cancelToken?: CancellationToken): Promise<string> {
    return await this.views.layouter.dotProjectsView(await this.computeProjectsOverview(cancelToken))
  }

  private async computeProjectsOverview(cancelToken?: CancellationToken): Promise<ComputedProjectsView> {
    const allProjects = this.services.shared.workspace.ProjectsManager.all
    const models = [] as LikeC4Model[]
    for (const project of allProjects) {
      const model = await this.builder.computeModel(project, cancelToken)
      if (cancelToken?.isCancellationRequested) {
        throw new Error('Operation cancelled')
      }
      if (model === LikeC4Model.EMPTY) {
        logger.debug(`Project ${project} is empty, skipping`)
        continue
      }
      models.push(model)
    }
    if (!hasAtLeast(models, 1)) {
      throw new Error('No models found')
    }
    const manager = this.services.shared.workspace.ProjectsManager
    const selected = selectProjectsOverview(
      manager.all.flatMap(id => {
        const overview = manager.getProject(id).config.projectsOverview
        if (!overview) {
          return []
        }
        return [{
          id,
          folder: manager.getProject(id).folder,
          overview,
        }]
      }),
    )
    if (selected.warning) {
      logger.warn(selected.warning)
    }
    const projectsView = computeProjectsView(models, selected.options)
    if (projectsView.nodes.length === 0) {
      throw new Error('No projects left in the overview. Check projectsOverview.exclude')
    }
    return projectsView
  }

  getErrors(): Array<{
    message: string
    line: number
    range: Range
    sourceFsPath: string
  }> {
    return pipe(
      this.services.shared.workspace.LangiumDocuments.userDocuments.toArray(),
      flatMap(doc => {
        return pipe(
          doc.diagnostics ?? [],
          filter(isErrorDiagnostic),
          map(({ message, range }) => ({
            message: typeof message === 'string' ? message : message.value,
            line: range.start.line,
            range,
            sourceFsPath: doc.uri.fsPath,
          })),
        )
      }),
    )
  }

  locate(params: Locate.Params): Locate.Res {
    switch (true) {
      case 'element' in params:
        return this.services.likec4.ModelLocator.locateElement(
          params.element,
          params.projectId as ProjectId,
          params.property,
        )
      case 'relation' in params:
        return this.services.likec4.ModelLocator.locateRelation(params.relation, params.projectId as ProjectId)
      case 'view' in params:
        return this.services.likec4.ModelLocator.locateView(params.view, params.projectId as ProjectId)
      case 'deployment' in params:
        return this.services.likec4.ModelLocator.locateDeploymentElement(
          params.deployment,
          params.projectId as ProjectId,
          params.property,
        )
      default:
        nonexhaustive(params)
    }
  }

  documentText(uri: string): string | undefined {
    const doc = this.services.shared.workspace.LangiumDocuments.getDocument(URI.parse(uri))
    return doc?.textDocument.getText()
  }

  /**
   * Formats documents sequentially and returns a map of document URI → formatted source text.
   *
   * Sequential processing is required because `LikeC4Formatter` (and Langium's `AbstractFormatter`)
   * stores per-call mutable state on the instance (`this.collector`, `this.extendedFormattingCommands`),
   * so concurrent calls on the same formatter would corrupt each other's state.
   */
  async format(options?: FormatOptions): Promise<Map<string, string>> {
    const langiumDocuments = this.services.shared.workspace.LangiumDocuments
    const formatter = this.services.lsp.Formatter
    const fmtOptions = buildFormattingOptions(options)

    const documents = this.collectDocumentsToFormat(langiumDocuments, options)
    documents.sort((a, b) => a.uri.toString().localeCompare(b.uri.toString()))

    const result = new Map<string, string>()
    for (const doc of documents) {
      const docUri = doc.uri.toString()
      const edits = await formatter.formatDocument(doc, {
        options: fmtOptions,
        textDocument: { uri: docUri },
      })
      const text = edits.length === 0
        ? doc.textDocument.getText()
        : TextDocument.applyEdits(doc.textDocument, edits)
      result.set(docUri, text)
    }
    return result
  }

  /**
   * Collects deduplicated documents to format based on the given options.
   *
   * - No filters specified → all documents from all projects.
   * - `projectIds` specified → all documents from those projects.
   * - `documentUris` specified → those specific documents.
   * - Both → union of the above (deduplicated).
   */
  private collectDocumentsToFormat(
    langiumDocuments: LikeC4Services['shared']['workspace']['LangiumDocuments'],
    options?: FormatOptions,
  ): LikeC4LangiumDocument[] {
    const projectIds = options?.projectIds ?? []
    const documentUris = options?.documentUris ?? []

    const byUri = new Map<string, LikeC4LangiumDocument>()

    // Collect documents from projects
    if (projectIds.length > 0) {
      for (const projectId of projectIds) {
        for (const doc of langiumDocuments.projectDocuments(projectId)) {
          byUri.set(doc.uri.toString(), doc)
        }
      }
    } else if (documentUris.length === 0) {
      // No filters at all — scan all projects
      for (const projectId of this.projectsManager.all) {
        for (const doc of langiumDocuments.projectDocuments(projectId)) {
          byUri.set(doc.uri.toString(), doc)
        }
      }
    }

    // Collect explicitly specified documents
    for (const uriStr of documentUris) {
      if (byUri.has(uriStr)) continue
      let doc
      try {
        doc = langiumDocuments.getDocument(URI.parse(uriStr))
      } catch {
        logger.warn(`format: skipping unknown document ${uriStr}`)
        continue
      }
      if (!isLikeC4LangiumDocument(doc)) {
        logger.warn(`format: skipping unknown document ${uriStr}`)
        continue
      }
      byUri.set(uriStr, doc)
    }

    return [...byUri.values()]
  }

  async dispose(): Promise<void> {
    try {
      logger.debug('disposing LikeC4LanguageServices')
      this.services.likec4.FqnIndex.dispose()
      this.services.likec4.DeploymentsIndex.dispose()
      this.services.likec4.ModelParser.dispose()
      this.services.likec4.ModelBuilder.dispose()
      this.services.likec4.Views.dispose()
      this.services.likec4.DescriptionFiles.dispose()
      this.services.likec4.LastSeen.dispose()
      this.services.Rpc.dispose()
      this.services.shared.workspace.ManualLayouts.dispose()
      this.services.shared.workspace.ProjectsManager.dispose()
      await this.services.shared.workspace.Unstorage.dispose()
    } catch (e) {
      logger.error(loggable(e))
    }
    try {
      await this.services.shared.workspace.FileSystemWatcher.dispose()
    } catch (e) {
      logger.error(loggable(e))
    } finally {
      logger.debug('LikeC4LanguageServices disposed')
    }
  }
}

function buildFormattingOptions(options?: FormatOptions): FormattingOptions {
  return {
    tabSize: options?.tabSize ?? 2,
    insertSpaces: options?.insertSpaces ?? true,
    ...(options?.trimTrailingWhitespace != null && { trimTrailingWhitespace: options.trimTrailingWhitespace }),
    ...(options?.insertFinalNewline != null && { insertFinalNewline: options.insertFinalNewline }),
    ...(options?.trimFinalNewlines != null && { trimFinalNewlines: options.trimFinalNewlines }),
  }
}
