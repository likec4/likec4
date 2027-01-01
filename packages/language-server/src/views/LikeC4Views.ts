// oxlint-disable typescript/no-floating-promises
import type {
  ComputedView,
  DiagramView,
  LayoutedView,
  LayoutType,
  ProjectId,
  ViewId,
} from '@likec4/core'
import type { LikeC4Model } from '@likec4/core/model'
import type { AILayoutHints } from '@likec4/layouts/ai'
import type { Writable } from 'type-fest'
import type { CancellationToken } from 'vscode-languageserver'
import type { LikeC4ModelBuilder } from '../model/model-builder'
import type { LikeC4Services } from '../module'
import {
  _layout,
  applyCachedLayout,
  applyManualLayout,
  calcDriftsFromSnapshot,
  DefaultMap,
  invariant,
} from '@likec4/core'
import { type AdhocViewPredicate, computeAdhocView } from '@likec4/core/compute-view'
import { type LayoutTaskParams, type QueueGraphvizLayoter, GraphvizLayouter } from '@likec4/layouts'
import { type Logger, loggable } from '@likec4/log'
import { type WorkspaceCache, Disposable, interruptAndCheck } from 'langium'
import { isPlainObject, isTruthy, values } from 'remeda'
import { type Storage, prefixStorage } from 'unstorage'
import { logger as rootLogger, logWarnError } from '../logger'
import { AutoDispose, performanceMark } from '../utils'

export type GraphvizOut = {
  readonly dot: string
  readonly diagram: LayoutedView
}

type GraphvizSvgOut = {
  readonly id: ViewId
  readonly dot: string
  readonly svg: string
}

export type LayoutViewParams = {
  viewId: ViewId
  /**
   * Type of layout to apply
   * - 'manual' - applies manual layout if any
   * - 'auto' - returns latest version with drifts from manual layout if any
   * - undefined - returns latest layout as is
   */
  layoutType?: LayoutType | undefined
  projectId?: ProjectId | undefined
  cancelToken?: CancellationToken | undefined
  /** Optional AI-generated layout hints */
  layoutHints?: AILayoutHints | undefined
}
export interface LikeC4Views extends Disposable {
  readonly layouter: GraphvizLayouter
  /**
   * Returns computed views (i.e. views with predicates computed)
   *
   * @param projectId - project id, if not specified - uses the default project
   */
  computedViews(projectId?: ProjectId | undefined, cancelToken?: CancellationToken): Promise<ComputedView[]>
  /**
   * Layouts all views (ignoring any manual snapshots).
   * Results are cached, this is the source of `$data.views` in `LikeC4LanguageServices.layoutedModel`.
   *
   * @param projectId - project id, if not specified - uses the default project
   */
  layoutAllViews(
    projectId?: ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<GraphvizOut[]>
  /**
   * Layouts a view.
   * If `layoutType` is 'manual' - applies manual layout if any.
   * If `layoutType` is 'auto' - returns latest version with drifts from manual layout if any
   * If not specified - returns latest layout as is
   *
   * If `layoutHints` are provided, they will be used, ignoring any manual snapshots, and the resulting layout will not be cached (i.e. it will be computed on every call)
   *
   * If view not found in model, but there is a snapshot - it will be returned (with empty DOT)
   */
  layoutView(params: LayoutViewParams): Promise<GraphvizOut | null>
  /**
   * Returns diagrams - layouted views with manual layouts applied (if any).
   *
   * Equivalent to `$layouted` of each view in `LikeC4LanguageServices.layoutedModel`
   * (both use `applyManualLayout` from `@likec4/core`).
   *
   * @param projectId - project id, if not specified - uses the default project
   * @deprecated Use `LikeC4LanguageServices.layoutedModel` and `$layouted` of its views instead
   */
  diagrams(projectId?: ProjectId | undefined, cancelToken?: CancellationToken): Promise<Array<DiagramView>>
  /**
   * Returns all layouted views as Graphviz output (i.e. views with layout computed)
   * @param projectId - project id, if not specified - uses the default project
   */
  viewsAsGraphvizOut(projectId?: ProjectId | undefined, cancelToken?: CancellationToken): Promise<Array<GraphvizSvgOut>>
  /**
   * Open view in the preview panel.
   * (works only if running as a vscode extension)
   *
   * @param projectId - project id, if not specified - uses the default project
   */
  openView(viewId: ViewId, projectId?: ProjectId | undefined): Promise<void>

  /**
   * Computes and layouts an adhoc view (not defined in the model)
   *
   * @param projectId - project id, if not specified - uses the default project
   */
  adhocView(predicates: AdhocViewPredicate[], projectId?: ProjectId | undefined): Promise<LayoutedView>
}

const viewsLogger = rootLogger.getChild('views')

export class DefaultLikeC4Views extends AutoDispose implements LikeC4Views {
  #storage: Storage
  #projectStorages = new DefaultMap((projectId: ProjectId) =>
    new ProjectStorage({
      projectId,
      storage: prefixStorage(this.#storage, projectId),
      layouter: () => this.layouter,
    })
  )

  private ModelBuilder: LikeC4ModelBuilder

  constructor(private services: LikeC4Services) {
    super(services.shared)
    this.ModelBuilder = services.likec4.ModelBuilder
    this.#storage = prefixStorage(services.shared.workspace.Unstorage, 'views')

    this.onDispose(
      Disposable.create(() => {
        this.#projectStorages.clear()
      }),
      services.shared.workspace.WorkspaceManager.onForceCleanCache(() => {
        viewsLogger.info`force clean cache`
        this.#projectStorages.clear()
        clearStorage(this.#storage).catch(err => viewsLogger.warn(loggable(err)))
      }),
      services.shared.workspace.ManualLayouts.onManualLayoutUpdate(({ projectId, viewId }) => {
        if (!this.#projectStorages.has(projectId)) {
          return
        }
        if (viewId) {
          void this.projectStorage(projectId).clearView(viewId)
        } else {
          // Unknown view (e.g. folder with snapshots was deleted)
          this.projectStorage(projectId).clearAll()
        }
      }),
    )
  }

  get layouter(): QueueGraphvizLayoter {
    return this.services.likec4.Layouter
  }

  async computedViews(
    projectId?: ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<ComputedView[]> {
    const likeC4Model = await this.ModelBuilder.computeModel(projectId, cancelToken)
    return values(likeC4Model.$data.views)
  }

  private async _layoutAllViews(
    likeC4Model: LikeC4Model.Computed,
    cancelToken?: CancellationToken,
  ): Promise<GraphvizOut[]> {
    const views = values(likeC4Model.$data.views)
    if (views.length === 0) {
      return []
    }
    const projectId = likeC4Model.project.id
    const logger = viewsLogger.getChild(projectId)
    const projectScope = this.projectStorage(projectId)
    const tasks = [] as LayoutTaskParams[]
    const styles = likeC4Model.$styles
    const results = [] as GraphvizOut[]
    //
    for (const view of views) {
      const task = { view, styles }
      let cached = await projectScope.get(task)
      if (cached) {
        results.push(cached)
        continue
      }
      tasks.push(task)
    }
    if (results.length > 0) {
      if (tasks.length > 0) {
        logger.trace`cached ${results.length} views, still need to layout ${tasks.length} views`
      } else {
        logger.trace`cached all ${results.length} views`
      }
    }
    if (tasks.length > 0) {
      const m0 = performanceMark()
      const engine = this.layouter.graphvizPort.name
      logger.debug` -> layouting ${tasks.length} views`
      await this.layouter.batchLayout({
        batch: tasks,
        cancelToken,
        onSuccess: (task, result) => {
          results.push(
            projectScope.remember(task, result, engine),
          )
        },
        onError: (task, error) => {
          logger.warn(`Fail layout view ${task.view.id}`, { error })
        },
      })
      logger.debug` <- layouted ${tasks.length} views in ${m0.pretty}`
    }
    if (cancelToken) {
      await interruptAndCheck(cancelToken)
    }
    if (results.length !== views.length) {
      logger.warn`${results.length} of ${views.length} views were layouted`
    }

    return results
  }
  async layoutAllViews(
    projectId?: ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<GraphvizOut[]> {
    const likeC4Model = await this.ModelBuilder.computeModel(projectId, cancelToken)
    return await this._layoutAllViews(likeC4Model, cancelToken)
  }

  async layoutView({
    viewId,
    layoutType,
    projectId,
    cancelToken,
    layoutHints,
  }: LayoutViewParams): Promise<GraphvizOut | null> {
    const model = await this.ModelBuilder.computeModel(projectId, cancelToken)
    const view = model.findView(viewId)?.$view
    projectId = model.project.id
    const logger = viewsLogger.getChild(projectId)

    if (layoutHints) {
      invariant(view, `View ${viewId} not found in model`) // if layoutHints are provided, the view must exist
      logger.debug`using provided AI layout hints for view ${viewId}`
      const { dot, diagram } = await this.layouter.aiLayout(
        {
          view,
          styles: model.$styles,
        },
        layoutHints,
      )
      return { dot, diagram }
    }

    const projectScope = this.projectStorage(projectId)

    if (!view) {
      logger.warn`view ${viewId} not found in model`
      const snapshot = model.findManualLayout(viewId)
      if (snapshot && layoutType !== 'manual') {
        logger.warn`view ${viewId} has manual layout, but requested layout type is ${layoutType}, returning null`
        return null
      }
      if (snapshot) {
        logger.info`found manual layout for ${viewId}`

        let diagram = { ...snapshot } as Writable<LayoutedView>
        diagram.drifts = [
          'removed',
        ]
        diagram._layout = 'manual'
        return {
          diagram: diagram,
          dot: '# manual layout',
        }
      }
      return null
    }
    try {
      const task = {
        view,
        styles: model.$styles,
      }
      const out = await projectScope.getOrExecute(task)
      if (isTruthy(layoutType)) {
        return {
          dot: out.dot,
          diagram: this.withLayoutType(out.diagram, model, layoutType),
        }
      }
      return out
    } catch (e) {
      const errMessage = loggable(e)
      logger.warn(errMessage)
      this.reportViewError(view, projectId, errMessage)
      return Promise.reject(e)
    }
  }

  async diagrams(
    projectId?: ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<Array<LayoutedView>> {
    const likeC4Model = await this.ModelBuilder.computeModel(projectId, cancelToken)
    const layouted = await this._layoutAllViews(likeC4Model, cancelToken)

    return layouted.map(({ diagram }) => {
      // Apply manual layout if any
      return this.withLayoutType(diagram, likeC4Model, 'manual')
    })
  }

  async viewsAsGraphvizOut(
    projectId?: ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<Array<GraphvizSvgOut>> {
    projectId = this.services.shared.workspace.ProjectsManager.ensureProjectId(projectId)
    // the cache is one for the workspace: without the project, all get the views of the first one asked for
    const KEY = `All-LayoutedViews-DotWithSvg:${projectId}`
    const cache = this.services.shared.workspace.Cache as WorkspaceCache<string, GraphvizSvgOut[]>
    if (cache.has(KEY)) {
      return await Promise.resolve(cache.get(KEY)!)
    }
    const likeC4Model = await this.ModelBuilder.computeModel(projectId, cancelToken)
    const views = values(likeC4Model.$data.views)
    if (views.length === 0) {
      return []
    }
    const tasks = views.map(async view => {
      const { dot, svg } = await this.layouter.svg({
        view,
        styles: likeC4Model.$styles,
      })
      return {
        id: view.id,
        dot,
        svg,
      }
    })
    const succeed = [] as GraphvizSvgOut[]
    const settledResult = await Promise.allSettled(tasks)
    for (const result of settledResult) {
      if (result.status === 'fulfilled') {
        succeed.push(result.value)
      } else {
        logWarnError(result.reason)
      }
    }
    cache.set(KEY, succeed)
    return succeed
  }

  /**
   * Open a view in the preview panel.
   */
  async openView(viewId: ViewId, projectId: ProjectId): Promise<void> {
    await this.services.Rpc.openView({ viewId, projectId })
  }

  async adhocView(predicates: AdhocViewPredicate[], projectId?: ProjectId | undefined): Promise<LayoutedView> {
    viewsLogger.trace`layouting adhoc view...`
    const likeC4Model = await this.ModelBuilder.computeModel(projectId)
    const view = computeAdhocView(likeC4Model, predicates)
    const { diagram } = await this.layouter.layout({
      view: {
        ...view,
        hash: '',
        _type: 'element',
      },
      styles: likeC4Model.$styles,
    })
    viewsLogger.debug`layouting adhoc view... done`
    return diagram
  }

  private reportViewError(view: ComputedView, projectId: ProjectId, error: string): void {
    this.projectStorage(projectId).reportViewError(view, () => {
      this.services.shared.lsp.Connection?.window.showErrorMessage(`LikeC4: ${error}`)
    })
  }

  /**
   * Applies manual layout or calculates drifts from snapshot
   * if layoutType is specified
   */
  private withLayoutType<V extends LayoutedView<any>>(
    layouted: V,
    likec4model: LikeC4Model.Computed,
    requestedLayoutType?: LayoutType,
  ): V {
    if (!requestedLayoutType) {
      return layouted
    }
    const snapshot = likec4model.findManualLayout(layouted.id)
    if (!snapshot) {
      return layouted
    }

    if (layouted[_layout] === 'manual') {
      viewsLogger.error`layouted view ${layouted.id} has ${layouted[_layout]} layout, expected auto or none`
    }

    if (requestedLayoutType === 'manual') {
      if (layouted[_layout] === 'manual') {
        return layouted
      }
      return applyManualLayout(layouted, snapshot)
    }
    return calcDriftsFromSnapshot(layouted, snapshot)
  }

  protected projectStorage(projectId: ProjectId): ProjectStorage {
    return this.#projectStorages.get(projectId)
  }
}

class ProjectStorage {
  #logger: Logger

  #storage: Storage<GraphvizOut>
  #layouter: () => QueueGraphvizLayoter
  // Not in the storage: it may be on disk, and the error would not be shown after a restart
  #reportedErrors = new Set<ViewId>()

  constructor(opts: {
    projectId: ProjectId
    storage: Storage<any>
    layouter: () => QueueGraphvizLayoter
  }) {
    this.#logger = viewsLogger.getChild(opts.projectId)
    this.#storage = opts.storage
    this.#layouter = opts.layouter
  }

  async get(task: LayoutTaskParams): Promise<GraphvizOut | undefined> {
    const key = this.#cacheKey(task)
    const fromCache = await this.#fromCache(key, task)
    if (fromCache) {
      return fromCache
    }
    this.#logger.trace`cache miss for ${task.view.id}`
    return undefined
  }

  async getOrExecute(task: LayoutTaskParams): Promise<GraphvizOut> {
    const key = this.#cacheKey(task)
    const fromCache = await this.#fromCache(key, task)
    if (fromCache) {
      return fromCache
    }
    this.#logger.trace`cache miss for ${task.view.id}`
    const m0 = performanceMark()
    const engine = this.#layouter().graphvizPort.name
    const result = await this.#layouter().layout(task)
    this.#logger.trace(`layouted {view} in ${m0.pretty}`, { view: task.view.id })
    return this.remember(task, result, engine)
  }

  /**
   * Returns the cached layout merged with the current view.
   * Malformed entries (e.g. a damaged cache file) are removed and treated as a cache miss.
   */
  async #fromCache(key: string, task: LayoutTaskParams): Promise<GraphvizOut | undefined> {
    const cached = await this.#storage.get(key)
    if (!cached) {
      return undefined
    }
    if (isCachedLayout(cached)) {
      try {
        const result = mergeWithCachedLayout(task.view, cached)
        this.#logger.trace`cache hit for ${task.view.id}`
        return result
      } catch (error) {
        this.#logger.warn(`invalid cache entry for {view}`, { view: task.view.id, error })
      }
    }
    await this.#storage.remove(key).catch(err => this.#logger.warn(loggable(err)))
    return undefined
  }

  /**
   * @param engine - Graphviz engine when the layout was requested. If it was changed meanwhile (the language server
   *   receives the settings after the start), it is not known which one made the layout, so it is not stored.
   */
  remember(task: LayoutTaskParams, result: GraphvizOut, engine: string): GraphvizOut {
    if (engine === this.#layouter().graphvizPort.name) {
      this.#storage.set(this.#cacheKey(task), result).catch(err => {
        this.#logger.warn(loggable(err))
      })
    }
    this.resetViewError(task.view)
    return result
  }

  #cacheKey(task: LayoutTaskParams): string {
    return `v:${task.view.id}:${task.view.hash}:${task.styles.fingerprint}:${this.#layouter().graphvizPort.name}`
  }

  reportViewError(view: ComputedView, execIfNotReported: () => unknown) {
    if (!this.#reportedErrors.has(view.id)) {
      this.#reportedErrors.add(view.id)
      execIfNotReported()
    }
  }

  /**
   * Clears cache for a specific view
   */
  async clearView(viewId: ViewId) {
    this.resetViewError(viewId)
    const keys = await this.#storage.keys(`v:${viewId}:`)
    if (keys.length === 0) {
      return
    }
    this.#logger.trace`clear ${keys.length} cached entries for view ${viewId}`
    await Promise.all(keys.map(key => this.#storage.remove(key)))
  }

  /**
   * Clears entire cache for the project
   */
  clearAll() {
    this.#logger.trace`clear caches`
    this.#reportedErrors.clear()
    clearStorage(this.#storage).catch(err => this.#logger.warn(loggable(err)))
  }

  private resetViewError(view: ComputedView | ViewId) {
    this.#reportedErrors.delete(typeof view === 'string' ? view : view.id)
  }
}

/**
 * Removes all keys of the (possibly prefixed) storage.
 * `clear()` of a prefixed storage does not reach the driver mounted at the root.
 */
async function clearStorage(storage: Storage<any>): Promise<void> {
  const keys = await storage.keys()
  await Promise.all(keys.map(key => storage.remove(key)))
}

/**
 * Guards against malformed cache entries (e.g. a partially written file),
 * these are treated as a cache miss.
 */
function isCachedLayout(value: unknown): value is GraphvizOut {
  return isPlainObject(value)
    && typeof value['dot'] === 'string'
    && isPlainObject(value['diagram'])
    && Array.isArray(value['diagram']['nodes'])
    && Array.isArray(value['diagram']['edges'])
}

function mergeWithCachedLayout(current: ComputedView, cached: GraphvizOut): GraphvizOut {
  return {
    dot: cached.dot,
    diagram: applyCachedLayout(current, cached.diagram),
  }
}
