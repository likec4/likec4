import type { AnyTypes, BuilderMode, BuilderSpecification, Types } from '@likec4/core/builder'
import type { LikeC4Model } from '@likec4/core/model'
import type { LayoutedView, NonEmptyArray, ProjectId } from '@likec4/core/types'
import type {
  FormatOptions,
  LikeC4LanguageServices,
  LikeC4ModelBuilder,
  LikeC4ModelDiffs,
  LikeC4ModelEdits,
  LikeC4RemovalImpact,
  LikeC4Services,
  LikeC4SharedServices,
  LikeC4Views,
  ProjectsManager,
} from '@likec4/language-server'
import type { URI } from 'vscode-uri'
import { assertSpecificationCompatible, Builder } from '@likec4/core/builder'
import { generate as generateLikeC4Source } from '@likec4/generators/likec4'
import { type Logger, rootLogger } from '@likec4/log'
import { type LangiumDocument, DocumentState } from 'langium'
import { flatMap, hasAtLeast, join, map, pipe, prop } from 'remeda'
import k from 'tinyrainbow'

export interface LikeC4Langium {
  shared: LikeC4SharedServices
  likec4: LikeC4Services
}

export type {
  LikeC4LanguageServices,
}

const isErrorDiagnostic = (diagnostic: { severity?: number }): boolean => {
  return diagnostic.severity === 1
}

const isWarningDiagnostic = (diagnostic: { severity?: number }): boolean => {
  return diagnostic.severity === 2
}

/**
 * Validation diagnostic of a workspace document, as returned by
 * {@link LikeC4.getErrors} and {@link LikeC4.getWarnings}
 */
export interface LikeC4Diagnostic {
  message: string
  /**
   * Zero-based line of the diagnostic start, same as `range.start.line`
   */
  line: number
  range: {
    start: { line: number; character: number }
    end: { line: number; character: number }
  }
  sourceFsPath: string
}

/**
 * Options for {@link LikeC4.getErrors}, {@link LikeC4.getWarnings} and {@link LikeC4.hasErrors}
 */
export interface LikeC4DiagnosticsOptions {
  /**
   * Which documents to check:
   * - `'workspace'` (default) - all documents of the workspace
   * - `'included'` - only documents of the projects this instance is limited to
   *   (see {@link FromWorkspaceOptions.includeProjects}), including the files these projects include.
   *   Same as `'workspace'` if the instance is not limited.
   */
  scope?: 'workspace' | 'included' | undefined
}

export class LikeC4 {
  protected readonly langium: LikeC4Langium

  protected readonly logger: Logger

  /**
   * Projects this instance is limited to, `undefined` if all projects are available.
   * See {@link FromWorkspaceOptions.includeProjects}
   */
  protected readonly includedProjects: ReadonlyArray<ProjectId> | undefined

  constructor(
    langium: LikeC4Langium,
    logger: Logger = rootLogger,
    includedProjects?: ReadonlyArray<ProjectId>,
  ) {
    this.langium = langium
    this.logger = logger
    this.includedProjects = includedProjects
  }

  /**
   * File system path to the workspace root
   */
  get workspace(): string {
    return this.langium.shared.workspace.WorkspaceManager.workspaceUri.fsPath
  }

  /**
   * URI of the workspace root
   */
  get workspaceURI(): URI {
    return this.langium.shared.workspace.WorkspaceManager.workspaceUri
  }

  /**
   * URL of the workspace root
   */
  get workspaceURL(): URL {
    return this.langium.shared.workspace.WorkspaceManager.workspaceURL
  }

  get languageServices(): LikeC4LanguageServices {
    return this.langium.likec4.likec4.LanguageServices
  }

  get projectsManager(): ProjectsManager {
    return this.langium.shared.workspace.ProjectsManager
  }

  get viewsService(): LikeC4Views {
    return this.langium.likec4.likec4.Views
  }

  get modelBuilder(): LikeC4ModelBuilder {
    return this.langium.likec4.likec4.ModelBuilder
  }

  /**
   * Model diffs: list diffs, compare views, apply or discard diffs
   */
  get modelDiffs(): LikeC4ModelDiffs {
    return this.langium.likec4.likec4.ModelDiffs
  }

  /**
   * Safe delete dry run: what removing an element takes with it
   */
  get removalImpact(): LikeC4RemovalImpact {
    return this.langium.likec4.likec4.RemovalImpact
  }

  /**
   * Edits of the model sources (apply or discard a diff, safe delete): preview, apply and roll back
   */
  get modelEdits(): LikeC4ModelEdits {
    return this.langium.likec4.likec4.ModelEdits
  }

  private get LangiumDocuments() {
    return this.langium.shared.workspace.LangiumDocuments
  }

  ensureSingleProject(): void {
    if (this.includedProjects) {
      if (this.includedProjects.length > 1) {
        this.logger.error(`Multiple projects included: [${this.includedProjects.join(', ')}]`)
        throw new Error(`Multiple projects found`)
      }
      return
    }
    const projects = this.languageServices.projects()
    if (projects.length > 1) {
      this.logger.error(`Multiple projects found:
${projects.map(p => `  - ${p.folder.fsPath}`).join('\n')}

Please specify a project folder`)
      throw new Error(`Multiple projects found`)
    }
  }

  /**
   * Resolves the project to work with.
   *
   * - If `project` is given, checks that it is registered (and included, see {@link FromWorkspaceOptions.includeProjects})
   * - If not, returns the only available project, or throws if there are several
   *
   * @throws if the project cannot be resolved
   */
  ensureProjectId(project?: string | undefined): ProjectId {
    const included = this.includedProjects
    if (!included) {
      return this.projectsManager.ensureProjectId(project as ProjectId | undefined)
    }
    if (!project) {
      const [first, ...rest] = included
      if (first && rest.length === 0) {
        return first
      }
      throw new Error(`Specify exact project, included: [${included.join(', ')}]`)
    }
    const projectId = this.projectsManager.ensureProjectId(project as ProjectId)
    if (!included.includes(projectId)) {
      throw new Error(`Project "${project}" is not included, included: [${included.join(', ')}]`)
    }
    return projectId
  }

  /**
   * Returns diagrams - views layouted using Graphviz, with manual layouts applied (if any).
   *
   * Equivalent to `[...(await likec4.layoutedModel()).views()].map(v => v.$layouted)`,
   * but loses the auto-layouted version of views and the model itself.
   *
   * @deprecated Use {@link layoutedModel} and `$layouted` of its views instead:
   * ```ts
   * const model = await likec4.layoutedModel(project)
   * const diagrams = [...model.views()].map(v => v.$layouted)
   * ```
   */
  async diagrams(project?: string | undefined): Promise<LayoutedView[]> {
    const projectId = this.ensureProjectId(project)
    return await this.viewsService.diagrams(projectId as ProjectId)
  }

  /**
   * Builds LikeC4Model from all documents
   * Only computes view predicates {@link ComputedView} - i.e. no layout
   * Not ready for rendering, but enough to traverse
   *
   * Sync version does not read manual layouts
   * Use {@link computedModel} for a version that includes manual layouts
   */
  syncComputedModel(project?: string | undefined): LikeC4Model.Computed {
    const projectId = this.ensureProjectId(project)
    return this.modelBuilder.unsafeSyncComputeModel(projectId)
  }

  /**
   * Builds LikeC4Model from all documents
   * Only computes view predicates {@link ComputedView} - i.e. no layout
   * Not ready for rendering, but enough to traverse
   */
  async computedModel(project?: string | undefined): Promise<LikeC4Model.Computed> {
    const projectId = this.ensureProjectId(project)
    return await this.modelBuilder.computeModel(projectId)
  }

  /**
   * Returns the parsed model — elements, relations, views, deployments, globals
   * and imports as parsed from DSL, BEFORE view computation or layout.
   *
   * Use this when you need to inspect the raw parsed shape, or as input to
   * {@link toBuilder} for programmatic enrichment.
   */
  async parsedModel(project?: string | undefined): Promise<LikeC4Model.Parsed> {
    const projectId = this.ensureProjectId(project)
    const parsed = await this.modelBuilder.parseModel(projectId)
    if (!parsed) {
      throw new Error(`Failed to parse model for project "${projectId}"`)
    }
    return parsed
  }

  /**
   * Returns a {@link Builder} seeded with the parsed model of the given project.
   *
   * This unblocks programmatic enrichment — you can chain `.model(...)`,
   * `.deployment(...)` and `.views(...)` on the returned builder to add new
   * elements, relations and views on top of what was loaded from DSL.
   *
   * The builder is `editable` by default: re-declaring an element that already
   * exists (same FQN, same kind) edits it in place rather than throwing — which
   * is what you usually want when patching a loaded model. Pass `'strict'` to
   * get the strict builder where duplicate FQNs always throw (see
   * {@link BuilderMode}).
   *
   * Type-safety note: the returned builder is `Builder<AnyTypes>` — element
   * kinds, FQNs, view ids and tags are only known at runtime. See
   * {@link Builder.fromParsed} for details.
   *
   * @example
   * ```ts
   * const likec4 = await LikeC4.fromWorkspace('/path/to/workspace')
   * const enriched = (await likec4.toBuilder())
   *   .model(({ system, component }, _) =>
   *     _(system('monitoring').with(component('grafana'))),
   *   )
   *   .toLikeC4Model()
   *
   * // Strict builder — re-declaring an existing FQN throws:
   * const strict = await likec4.toBuilder('strict')
   * ```
   */
  async toBuilder(mode: BuilderMode = 'editable', project?: string | undefined): Promise<Builder<AnyTypes>> {
    const parsed = await this.parsedModel(project)
    return Builder.fromParsed(parsed.$data, mode)
  }

  /**
   * Like {@link toBuilder}, but validates the given `specification` against the
   * loaded model and returns a **typed** builder.
   *
   * Use this when your code authors the model with the same specification as the
   * DSL: pass that spec and get a `Builder<Types.FromSpecification<Spec>>` with
   * autocomplete on element / deployment / relationship kinds, tags and metadata
   * keys — replacing the unchecked `as unknown as Builder<...>` cast.
   *
   * Validation is **subset-based**: every kind / tag / metadata key you declare
   * must exist in the loaded model (otherwise the produced types would lie and we
   * throw). The loaded model may contain *extra* kinds you didn't declare — you
   * simply won't get typed helpers for them.
   *
   * Like {@link toBuilder}, the builder is `editable` by default — pass
   * `mode: 'strict'` for the throw-on-duplicate builder.
   *
   * Note: existing FQNs and view ids from the loaded model are still NOT part of
   * the static type set (only kinds/tags/metadata keys are) — see
   * {@link Builder.fromParsed}.
   *
   * @example
   * ```ts
   * const specification = {
   *   elements: ['actor', 'system', 'component'],
   *   tags: ['external'],
   * } as const
   *
   * const builder = await likec4.toTypedBuilder({ specification })
   * const enriched = builder
   *   .model(({ system, component }, _) =>
   *     _(system('monitoring').with(component('grafana'))),
   *   )
   *   .toLikeC4Model()
   * ```
   */
  async toTypedBuilder<const Spec extends BuilderSpecification>(
    options: {
      /** The specification your code expects — validated against the loaded model. */
      specification: Spec
      /** Duplicate handling, defaults to `'editable'` (see {@link toBuilder}). */
      mode?: BuilderMode
      /** Project name to seed from (for multi-project workspaces). */
      project?: string
    },
  ): Promise<Builder<Types.FromSpecification<Spec>>> {
    const { specification, mode = 'editable', project } = options
    const parsed = await this.parsedModel(project)
    assertSpecificationCompatible(specification, parsed.$data.specification)
    return Builder.fromParsed(parsed.$data, mode) as unknown as Builder<Types.FromSpecification<Spec>>
  }

  /**
   * Renders the parsed model of the given project back to LikeC4 DSL source.
   *
   * The output is a single, formatted `.c4` string containing the specification,
   * model, deployment and views blocks. This round-trip is intentionally LOSSY:
   * comments, source positions and original formatting are not preserved.
   *
   * Useful for "load + patch + emit" workflows where the source of truth is
   * external (e.g. a service catalogue or Terraform state) and DSL files are
   * regenerated wholesale.
   *
   * To write the output to disk, use the `writeDSL` helper from
   * `@likec4/language-services/node`.
   */
  async toDSL(project?: string | undefined): Promise<string> {
    const parsed = await this.parsedModel(project)
    return generateLikeC4Source(parsed.$data)
  }

  /**
   * Returns ids of the available projects.
   * If the instance is limited with {@link FromWorkspaceOptions.includeProjects}, returns only those (still registered).
   */
  projects(): NonEmptyArray<ProjectId> {
    if (this.includedProjects) {
      const registered = new Set<ProjectId>(this.projectsManager.all)
      const projects = this.includedProjects.filter(id => registered.has(id))
      if (!hasAtLeast(projects, 1)) {
        throw new Error(`None of the included projects are registered: [${this.includedProjects.join(', ')}]`)
      }
      return projects
    }
    return map(this.languageServices.projects(), prop('id'))
  }

  /**
   * Same as {@link computedModel()}, but also layouts views. Ready for rendering.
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
   * Keeping them separate allows switching between auto and manual layouts and detecting layout drifts.
   * Serialized `$data` is enough: manual layouts are applied again after `LikeC4Model.create($data)`.
   * Do not read positions from `$data.views` directly, these are auto-layouted.
   *
   * @example
   * ```ts
   * import { LikeC4 } from 'likec4'
   *
   * const likec4 = await LikeC4.fromWorkspace('path/to/workspace')
   * const model = await likec4.layoutedModel()
   * const view = model.view('index').$layouted // ready for rendering, with manual layout applied
   * ```
   */
  async layoutedModel(project?: string | undefined): Promise<LikeC4Model.Layouted> {
    const projectId = this.ensureProjectId(project)
    return await this.languageServices.layoutedModel(projectId)
  }

  /**
   * Returns validation errors of all documents in the workspace,
   * or of the included projects only, see {@link LikeC4DiagnosticsOptions.scope}
   */
  getErrors(options?: LikeC4DiagnosticsOptions): LikeC4Diagnostic[] {
    return this.collectDiagnostics(isErrorDiagnostic, options)
  }

  /**
   * Returns validation warnings of all documents in the workspace,
   * or of the included projects only, see {@link LikeC4DiagnosticsOptions.scope}.
   * Warnings do not make the model invalid, see {@link getErrors}
   */
  getWarnings(options?: LikeC4DiagnosticsOptions): LikeC4Diagnostic[] {
    return this.collectDiagnostics(isWarningDiagnostic, options)
  }

  /**
   * Documents to check for diagnostics, see {@link LikeC4DiagnosticsOptions.scope}
   */
  private diagnosticDocuments(options?: LikeC4DiagnosticsOptions) {
    const docs = this.LangiumDocuments.userDocuments.toArray()
    const included = this.includedProjects
    if (options?.scope !== 'included' || !included) {
      return docs
    }
    const projectsManager = this.projectsManager
    // skip projects that are no longer registered (e.g. removed config)
    const registered = new Set<ProjectId>(projectsManager.all)
    const projectIds = included.filter(id => registered.has(id))
    return docs.filter(doc => projectIds.some(projectId => projectsManager.isIncluded(projectId, doc)))
  }

  private collectDiagnostics(
    predicate: (diagnostic: { severity?: number }) => boolean,
    options?: LikeC4DiagnosticsOptions,
  ): LikeC4Diagnostic[] {
    return this.diagnosticDocuments(options).flatMap(doc => {
      const diagnostics = doc.diagnostics?.filter(predicate) ?? []
      return diagnostics.map(({ message, range }) => ({
        message: typeof message === 'string' ? message : message.value,
        line: range.start.line,
        range,
        sourceFsPath: doc.uri.fsPath,
      }))
    })
  }

  /**
   * Checks if there are validation errors in the workspace,
   * or in the included projects only, see {@link LikeC4DiagnosticsOptions.scope}
   */
  hasErrors(options?: LikeC4DiagnosticsOptions): boolean {
    return this.diagnosticDocuments(options).some(doc => {
      return doc.diagnostics && doc.diagnostics.some(isErrorDiagnostic)
    })
  }

  /**
   * Prints validation errors of all documents in the workspace,
   * or of the included projects only, see {@link LikeC4DiagnosticsOptions.scope}
   * @returns true if there are errors
   */
  printErrors(options?: LikeC4DiagnosticsOptions): boolean {
    let hasErrors = false
    for (const doc of this.diagnosticDocuments(options)) {
      const errors = doc.diagnostics?.filter(isErrorDiagnostic) ?? []
      if (!hasAtLeast(errors, 1)) {
        continue
      }
      hasErrors = true
      const messages = pipe(
        errors,
        flatMap(validationError => {
          const line = validationError.range.start.line
          const messages =
            (typeof validationError.message === 'string' ? validationError.message : validationError.message.value)
              .split('\n')
          if (messages.length > 5) {
            messages.length = 5
            messages.push('...')
          }
          return messages
            .map((message, i) => {
              if (i === 0) {
                return '    ' + k.dim(`Line ${line}: `) + k.red(message)
              }
              return ' '.repeat(10) + k.red(message)
            })
        }),
        join('\n'),
      )
      this.logger.error(`Invalid ${doc.uri.fsPath}\n${messages}`)
    }
    return hasErrors
  }

  /**
   * Returns the number of parsed documents in the workspace
   */
  documentCount(): number {
    return [...this.LangiumDocuments.userDocuments].length
  }

  /**
   * Returns the file system paths of the parsed documents in the workspace
   */
  documentPaths(): string[] {
    return [...this.LangiumDocuments.userDocuments].map(doc => doc.uri.fsPath)
  }

  /**
   * Re-reads workspace documents from disk and waits until the model is rebuilt.
   *
   * Returns a revision of the sources afterwards. It changes when a document's text changed,
   * including when a file watcher already applied the edit before this call.
   * Callers that serve a cached model (the PNG export session) compare revisions
   * and refresh that cache when the revision changes.
   *
   * No-op when every file document already matches disk: the returned revision is unchanged.
   */
  async syncDocumentsFromDisk(): Promise<string> {
    const workspace = this.langium.shared.workspace
    for (let attempt = 0; attempt < 3; attempt++) {
      const { changed, deleted } = await this.documentsOutOfDate()
      if (changed.length === 0 && deleted.length === 0) {
        await this.ensureFileDocumentsValidated()
        return await this.sourceRevision()
      }
      let cancelled = false
      try {
        await workspace.WorkspaceLock.write(async (token) => {
          if (token.isCancellationRequested) {
            cancelled = true
            return
          }
          try {
            await workspace.DocumentBuilder.update(changed, deleted, token)
          } catch (error) {
            if (token.isCancellationRequested) {
              cancelled = true
              return
            }
            throw error
          }
          cancelled = token.isCancellationRequested
        })
      } catch (error) {
        if (attempt === 2) {
          throw error
        }
        continue
      }
      if (!cancelled) {
        await this.ensureFileDocumentsValidated()
        return await this.sourceRevision()
      }
    }
    const remaining = await this.documentsOutOfDate()
    if (remaining.changed.length > 0 || remaining.deleted.length > 0) {
      throw new Error('Workspace sources still differ from disk after the sync attempts were cancelled.')
    }
    await this.ensureFileDocumentsValidated()
    return await this.sourceRevision()
  }

  /**
   * File documents in the workspace.
   */
  private fileDocuments(): LangiumDocument[] {
    return [...this.LangiumDocuments.userDocuments].filter(doc => doc.uri.scheme === 'file')
  }

  /**
   * Waits until every file document has been built.
   * A cancelled update can leave new text in a document whose build is still behind.
   */
  private async ensureFileDocumentsValidated(): Promise<void> {
    const workspace = this.langium.shared.workspace
    const builder = workspace.DocumentBuilder
    const pending = () => this.fileDocuments().filter(doc => doc.state < DocumentState.Validated)
    if (pending().length === 0) {
      return
    }
    const phase = builderPhase(builder) ?? DocumentState.Validated
    if (phase < DocumentState.Validated) {
      await builder.waitUntil(DocumentState.Validated)
    }
    const left = pending()
    if (left.length === 0) {
      return
    }
    await workspace.WorkspaceLock.write(async (token) => {
      const still = pending()
      if (still.length === 0 || token.isCancellationRequested) {
        return
      }
      await builder.build(still, builder.updateBuildOptions, token)
    })
  }

  /**
   * File documents whose in-memory text differs from disk, and documents whose files are gone.
   */
  private async documentsOutOfDate(): Promise<{ changed: URI[]; deleted: URI[] }> {
    const fileSystem = this.langium.shared.workspace.FileSystemProvider
    const changed: URI[] = []
    const deleted: URI[] = []
    for (const doc of this.LangiumDocuments.userDocuments) {
      if (doc.uri.scheme !== 'file') {
        continue
      }
      // The workspace provider turns a missing file into an empty string.
      // An empty read of a path that no longer exists is a deletion.
      if (!(await fileSystem.exists(doc.uri))) {
        deleted.push(doc.uri)
        continue
      }
      let disk: string
      try {
        disk = await fileSystem.readFile(doc.uri)
      } catch (error) {
        if (isNotFound(error)) {
          deleted.push(doc.uri)
          continue
        }
        throw error
      }
      if (normalizeNewlines(disk) !== normalizeNewlines(documentText(doc))) {
        changed.push(doc.uri)
      }
    }
    return { changed, deleted }
  }

  /**
   * Digest of the in-memory text of file documents. Changes when a source changes.
   * URI and text are length-framed so distinct sources cannot share a revision.
   */
  private async sourceRevision(): Promise<string> {
    const docs = this.fileDocuments()
    docs.sort((a, b) => a.uri.toString().localeCompare(b.uri.toString()))
    const framed = docs.map((doc) => {
      const uri = doc.uri.toString()
      const text = documentText(doc)
      return `${uri.length}:${uri}\n${text.length}:${text}\n`
    }).join('')
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(framed))
    const hex = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
    return `${docs.length}:${hex}`
  }

  /**
   * Subscribe to model updates
   * @param listener Function called when the model is updated - receives the project ID that was updated
   * @returns A function to dispose the listener
   */
  onModelUpdate(listener: (projectId: ProjectId) => void): () => void {
    const sib = this.modelBuilder.onModelParsed((projectId) => listener(projectId))
    return () => {
      sib.dispose()
    }
  }

  /**
   * Formats documents and returns a map of document URI → formatted source text.
   *
   * Target selection uses union semantics:
   * - Omit both `projects` and `documentUris` to format **all** documents.
   * - Provide `projects` to include all documents from those projects.
   * - Provide `documentUris` to include specific documents.
   * - Provide both to format the **union** (deduplicated).
   */
  async format(options?: LikeC4FormatOptions): Promise<Map<string, string>> {
    const { projects, ...rest } = options ?? {}
    const formatOptions: FormatOptions = {
      ...rest,
      ...(projects && {
        projectIds: projects.map(p => this.ensureProjectId(p)),
      }),
    }
    return await this.languageServices.format(formatOptions)
  }

  async dispose(): Promise<void> {
    await this.languageServices.dispose()
  }

  async [Symbol.asyncDispose]() {
    await this.dispose()
  }
}

/**
 * Options for {@link LikeC4.format}.
 *
 * Same as {@link FormatOptions} but uses project name strings instead of {@link ProjectId}.
 */
export interface LikeC4FormatOptions {
  /** Include all documents from these projects (by name). */
  projects?: ReadonlyArray<string>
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

function builderPhase(builder: { currentPhase?: unknown }): number | undefined {
  return typeof builder.currentPhase === 'number' ? builder.currentPhase : undefined
}

function documentText(doc: LangiumDocument): string {
  return doc.textDocument.getText()
}

function normalizeNewlines(text: string): string {
  return text.replaceAll('\r\n', '\n')
}

function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'
}
