import type { RequestHandler, RequestHandler0, RequestType, RequestType0 } from 'vscode-jsonrpc'
import type { LikeC4Services } from './module'

import {
  type DiagramView,
  type ProjectId,
  invariant,
  nonexhaustive,
} from '@likec4/core'
import { LikeC4Model } from '@likec4/core/model'
import { Disposable, interruptAndCheck, isOperationCancelled, OperationCancelled, URI, UriUtils } from 'langium'
import { filter, funnel, keys, map, mapValues, once, pipe, sort } from 'remeda'
import {
  type CancellationToken,
  DiagnosticSeverity,
  LSPErrorCodes,
  ResponseError,
} from 'vscode-languageserver-protocol'
import { logger as rootLogger } from './logger'
import {
  ApplyModelEdit,
  BuildDocuments,
  ChangeView,
  DidChangeModelNotification,
  DidChangeProjectsNotification,
  DidRequestOpenViewNotification,
  DidRequestRemovalImpactNotification,
  FetchComputedModel,
  FetchDiffs,
  FetchLayoutedModel,
  FetchProjects,
  FetchProjectsOverview,
  FetchRemovalImpact,
  FetchTelemetryMetrics,
  FetchViewsFromAllProjects,
  GetDocumentTags,
  LayoutCompareView,
  LayoutView,
  Locate,
  PreviewModelEdit,
  ReloadProjects,
  RollbackModelEdit,
  ValidateLayout,
} from './protocol'
import { ADisposable } from './utils'

const logger = rootLogger.getChild('rpc')

export class Rpc extends ADisposable {
  constructor(private services: LikeC4Services) {
    super()
  }

  init = once(() => {
    const connection = this.services.shared.lsp.Connection
    if (!connection) {
      logger.info(`no connection, skip init ServerRpc`)
      return
    }
    logger.info(`init ServerRpc`)
    const likec4Services = this.services.likec4
    const workspace = this.services.shared.workspace
    const LangiumDocuments = workspace.LangiumDocuments
    const DocumentBuilder = workspace.DocumentBuilder

    // ----------
    const sendDidChangeModelNotification = (project: ProjectId) => {
      logger.debug`send ${'onDidChangeModel'} for project ${project}`
      connection.sendNotification(DidChangeModelNotification.type, { projectId: project }).catch(error => {
        logger.warn(`[ServerRpc] error sending onDidChangeModel for project {project}`, { error, project })
        return
      })
    }

    const notifyModelParsed = funnel(
      (project: ProjectId | Set<ProjectId>) => {
        if (typeof project === 'string') {
          sendDidChangeModelNotification(project)
          return
        }
        for (const p of project) {
          sendDidChangeModelNotification(p)
        }
      },
      {
        reducer: (accumulator, project: ProjectId) => {
          if (!accumulator || accumulator === project) {
            return project
          }
          if (accumulator instanceof Set) {
            accumulator.add(project)
            return accumulator
          }
          return new Set([accumulator, project])
        },
        triggerAt: 'end',
        minQuietPeriodMs: 130,
        maxBurstDurationMs: 400,
      },
    )
    // ----------
    const notifyProjectsUpdate = funnel(
      (batch: number) => {
        if (batch > 1) {
          logger.debug`send ${'DidChangeProjectsNotification'} (${batch} batched)`
        } else {
          logger.debug`send ${'DidChangeProjectsNotification'}`
        }
        connection.sendNotification(DidChangeProjectsNotification.type).catch(error => {
          logger.warn(`[ServerRpc] error sending DidChangeProjectsNotification:`, { error })
          return
        })
      },
      {
        reducer: (accumulator, req: number) => (accumulator ?? 0) + req,
        triggerAt: 'end',
        minQuietPeriodMs: 250,
        maxBurstDurationMs: 700,
      },
    )

    // Register immediately so requests sent during startup have a handler.
    const manager = workspace.WorkspaceManager
    const run = async <R>(token: CancellationToken, handle: () => R): Promise<Awaited<R>> => {
      try {
        if (!manager.isReady && !token.isCancellationRequested) {
          const cancelled = Promise.withResolvers<void>()
          const listener = token.onCancellationRequested(() => cancelled.resolve())
          try {
            await Promise.race([manager.ready, cancelled.promise])
          } finally {
            listener.dispose()
          }
        }
        if (token.isCancellationRequested) throw OperationCancelled
        return await handle()
      } catch (error) {
        if (isOperationCancelled(error)) {
          throw new ResponseError(LSPErrorCodes.RequestCancelled, 'The request has been cancelled.')
        }
        throw error
      }
    }

    // JSON-RPC passes the cancellation token first for parameterless methods.
    const onRequest0 = <R>(type: RequestType0<R, void>, handle: RequestHandler0<R, void>) =>
      connection.onRequest(type, token => run(token, () => handle(token)))
    const onRequest = <P, R>(type: RequestType<P, R, void>, handle: RequestHandler<P, R, void>) =>
      connection.onRequest(type, (params, token) => run(token, () => handle(params, token)))

    let isFirstBuild = true

    this.onDispose(
      Disposable.create(() => {
        notifyModelParsed.cancel()
        notifyProjectsUpdate.cancel()
      }),
      // ----------
      onRequest(FetchComputedModel.req, async ({ projectId, cleanCaches = false }, cancelToken) => {
        logger.debug`received request ${'fetchComputedModel'} for project ${projectId}`
        if (cleanCaches) {
          logger.debug`cleanCaches: ${cleanCaches}`
          if (projectId) {
            workspace.ManualLayouts.clearCaches()
            await workspace.ProjectsManager.rebuildProject(projectId as ProjectId)
          } else {
            await workspace.WorkspaceManager.rebuildAll()
          }
        }
        const likec4model = await likec4Services.ModelBuilder.computeModel(projectId as ProjectId, cancelToken)
        if (likec4model !== LikeC4Model.EMPTY) {
          return { model: likec4model.$data }
        }
        return { model: null }
      }),
      // ----------
      onRequest(FetchLayoutedModel.req, async ({ projectId }, cancelToken) => {
        logger.debug`received request ${'fetchLayoutedModel'} for project ${projectId}`
        const model = await likec4Services.LanguageServices.layoutedModel(projectId as ProjectId, cancelToken)
        if (model === null) {
          return { model: null }
        }
        // Views are auto-layouted, manual layouts are in `manualLayouts`
        // (applied by `LikeC4Model.create(data).view(id).$layouted`)
        return { model: model.$data }
      }),
      // ----------
      onRequest(LayoutView.req, async ({
        viewId,
        projectId,
        layoutType,
        hints,
      }, cancelToken) => {
        logger
          .debug`received request ${'layoutView'} for ${viewId} from project ${projectId} (layout type: ${
          layoutType ?? 'not set'
        })`
        const result = await likec4Services.Views.layoutView({
          viewId,
          projectId: projectId as ProjectId,
          layoutType,
          layoutHints: hints,
          cancelToken,
        })
        return { result }
      }),
      // ----------
      onRequest(ValidateLayout.req, async ({ projectId }, cancelToken) => {
        logger.debug`received request ${'validateLayout'} for project ${projectId}`
        const layouts = await likec4Services.Views.layoutAllViews(projectId as ProjectId, cancelToken)

        const result = reportLayoutDrift(layouts.map(l => l.diagram))

        return { result }
      }),
      // ----------
      onRequest0(FetchProjects.req, async () => {
        logger.debug`received request ${'FetchProjects'}`
        const docsByProject = LangiumDocuments.groupedByProject()
        return {
          projects: mapValues(docsByProject, (docs, projectId) => {
            const {
              folderUri,
              config: {
                name,
                title,
              },
            } = workspace.ProjectsManager.getProject(projectId)
            return {
              folder: folderUri.toString(),
              path: workspace.WorkspaceManager.relativePath(folderUri),
              config: {
                name,
                title,
              },
              docs: map(docs, d => d.uri.toString()),
            }
          }),
        } satisfies FetchProjects.Res
      }),
      // ----------
      onRequest0(ReloadProjects.req, async (cancelToken) => {
        logger.debug`received request ${'ReloadProjects'}`
        workspace.ManualLayouts.clearCaches()
        await workspace.ProjectsManager.reloadProjects(cancelToken)
        return
      }),
      // ----------
      onRequest0(FetchViewsFromAllProjects.req, async (cancelToken) => {
        logger.debug`received request ${'FetchViewsFromAllProjects'}`
        const views: FetchViewsFromAllProjects.Res['views'] = []
        for (const projectId of workspace.ProjectsManager.all) {
          await interruptAndCheck(cancelToken)
          try {
            const computedViews = await likec4Services.Views.computedViews(projectId, cancelToken)
            views.push(...pipe(
              computedViews,
              map(v => ({
                id: v.id,
                title: v.title ?? v.id,
                projectId,
              })),
              sort((a, b) => {
                if (a.id === 'index') {
                  return -1
                }
                if (b.id === 'index') {
                  return 1
                }
                return a.title.localeCompare(b.title)
              }),
            ))
          } catch (error) {
            logger.warn(`Failed to fetch views for project ${projectId}:`, { error })
          }
        }
        return { views }
      }),
      // ----------
      onRequest(BuildDocuments.req, async ({ docs }, cancelToken) => {
        const changed = docs.map(d => URI.parse(d))
        const isNotChanged = (d: URI) => !changed.some(c => UriUtils.equals(c, d))
        const deleted = LangiumDocuments.userDocuments
          .map(d => d.uri)
          .filter(isNotChanged)
          .toArray()

        logger.debug(
          `[ServerRpc] received request to build:
  changed (total ${changed.length}):${docs.map(d => '\n    - ' + d).join('')}
  deleted (total ${deleted.length}):${deleted.map(d => '\n    - ' + d.toString()).join('\n')}`,
        )

        if (!isFirstBuild && (changed.length + deleted.length) > 0) {
          await Promise.allSettled(
            [...changed, ...deleted].map(async d => {
              const uri = d.toString()
              logger.debug(`clear diagnostics for ${uri}`)
              try {
                await connection.sendDiagnostics({
                  uri,
                  diagnostics: [],
                })
              } catch (e) {
                // Ignore
                logger.warn(`error clearing diagnostics for ${uri}: ${e}`)
              }
            }),
          )
        }
        isFirstBuild = false
        await interruptAndCheck(cancelToken)
        await DocumentBuilder.update(changed, deleted, cancelToken)
      }),
      // ----------
      onRequest(Locate.req, params => {
        logger.debug`received request ${'locate'}, ${params}`
        const projectId = params.projectId as ProjectId | undefined
        switch (true) {
          case 'element' in params:
            return likec4Services.ModelLocator.locateElement(params.element, projectId, params.property)
          case 'relation' in params:
            return likec4Services.ModelLocator.locateRelation(params.relation, projectId)
          case 'astPath' in params:
            return likec4Services.ModelLocator.locateDynamicViewStep({
              view: params.view,
              astPath: params.astPath,
              projectId,
            })
          case 'view' in params:
            return likec4Services.ModelLocator.locateView(params.view, projectId)
          case 'deployment' in params:
            return likec4Services.ModelLocator.locateDeploymentElement(params.deployment, projectId, params.property)
          default:
            nonexhaustive(params)
        }
      }),
      // ----------
      onRequest(ChangeView.req, async (request) => {
        logger.debug`received request ${'changeView'} of ${request.viewId} from project ${request.projectId}`
        return await likec4Services.ModelChanges.applyChange(request)
      }),
      // ----------
      onRequest0(FetchTelemetryMetrics.req, async (cancelToken) => {
        let metrics: FetchTelemetryMetrics.Res['metrics'] = null
        for (const projectId of workspace.ProjectsManager.all) {
          try {
            const model = await likec4Services.ModelBuilder.computeModel(projectId, cancelToken)
            if (model === LikeC4Model.EMPTY) {
              continue
            }
            metrics ??= {
              elementKinds: 0,
              deploymentKinds: 0,
              relationshipKinds: 0,
              tags: 0,
              customColors: 0,
              elements: 0,
              deploymentNodes: 0,
              relationships: 0,
              views: 0,
              projects: 0,
            }
            metrics.elementKinds += keys(model.specification.elements).length
            metrics.deploymentKinds += keys(model.specification.deployments).length
            metrics.relationshipKinds += keys(model.specification.relationships).length
            metrics.tags += keys(model.specification.tags).length
            metrics.customColors += keys(model.specification.customColors ?? {}).length
            metrics.elements += keys(model.$data.elements).length
            metrics.deploymentNodes += [...model.deployment.nodes()].length
            metrics.relationships += keys(model.$data.relations).length
            metrics.views += keys(model.$data.views).length
            metrics.projects += 1
          } catch (err) {
            logger.warn(`Error fetching telemetry metrics for project ${projectId}`, { err })
          }
        }
        await interruptAndCheck(cancelToken)
        return {
          metrics,
        }
      }),
      // ----------
      onRequest(GetDocumentTags.req, async ({ documentUri }, cancelToken) => {
        const uri = URI.parse(documentUri)
        logger.debug`received request ${'GetDocumentTags'} for document ${uri}`
        const tags = await likec4Services.ModelLocator.locateDocumentTags(uri, cancelToken)
        return {
          projectId: workspace.ProjectsManager.ownerProjectId(uri),
          tags: tags ?? [],
        }
      }),
      // ----------
      onRequest0(FetchProjectsOverview.req, async (cancelToken) => {
        logger.debug`received request ${'FetchProjectsOverview'}`
        const projectsView = await likec4Services.LanguageServices.projectsOverview(undefined, cancelToken)
        return {
          projectsView,
        }
      }),
      // ----------
      onRequest(FetchDiffs.req, async ({ projectId }) => {
        logger.debug`received request ${'FetchDiffs'} for project ${projectId}`
        const diffs = await likec4Services.ModelDiffs.list(projectId)
        return { diffs }
      }),
      // ----------
      onRequest(LayoutCompareView.req, async params => {
        logger.debug`received request ${'LayoutCompareView'} for ${params.viewId} and diff ${params.diffId}`
        return { diagram: await likec4Services.ModelDiffs.layoutCompareView(params) }
      }),
      // ----------
      onRequest(FetchRemovalImpact.req, async ({ fqn, projectId }) => {
        logger.debug`received request ${'FetchRemovalImpact'} for ${fqn}`
        const [report, diagram] = await Promise.all([
          likec4Services.RemovalImpact.analyze([fqn], projectId),
          likec4Services.RemovalImpact.impactView([fqn], projectId),
        ])
        return { report, diagram }
      }),
      // ----------
      onRequest(PreviewModelEdit.req, async ({ request, projectId }) => {
        logger.debug`received request ${'PreviewModelEdit'} (${request.type})`
        const preview = await likec4Services.ModelEdits.preview(request, projectId)
        return 'error' in preview ? { preview: null, error: preview.error } : { preview }
      }),
      // ----------
      onRequest(ApplyModelEdit.req, async ({ request, token, projectId }) => {
        logger.debug`received request ${'ApplyModelEdit'} (${request.type})`
        return await likec4Services.ModelEdits.apply(request, { projectId, token })
      }),
      // ----------
      onRequest(RollbackModelEdit.req, async ({ editId }) => {
        logger.debug`received request ${'RollbackModelEdit'} ${editId ?? 'latest'}`
        return await likec4Services.ModelEdits.rollback(editId)
      }),
    )

    // Skip notifications emitted while the initial workspace is being built.
    void manager.ready.then(() => {
      if (this.isDisposed) return
      this.onDispose(
        likec4Services.ModelBuilder.onModelParsed((projectId) => notifyModelParsed.call(projectId)),
        workspace.ProjectsManager.onProjectsUpdate(() => notifyProjectsUpdate.call(1)),
      )
    }).catch(error => logger.error('Failed to initialize workspace notifications', { error }))

    function reportLayoutDrift(diagrams: DiagramView[]) {
      return pipe(
        diagrams,
        filter(d => !!d.hasLayoutDrift),
        map(d => {
          const loc = likec4Services.ModelLocator.locateView(d.id)
          invariant(loc, `View ${d.id} not found`)
          return {
            uri: loc.uri,
            viewId: d.id,
            severity: DiagnosticSeverity.Warning,
            message: `Layout drift detected for view '${d.id}'`,
            range: loc.range,
          }
        }),
      )
    }
  })

  async openView(params: DidRequestOpenViewNotification.Params): Promise<void> {
    const lspConnection = this.services.shared.lsp.Connection
    if (!lspConnection) {
      logger.warn('No LSP connection')
      return
    }
    await lspConnection.sendNotification<DidRequestOpenViewNotification.Params>(
      DidRequestOpenViewNotification.type,
      params,
    )
  }

  /**
   * Asks the client to show the removal impact of an element.
   */
  async requestRemovalImpact(params: DidRequestRemovalImpactNotification.Params): Promise<void> {
    const lspConnection = this.services.shared.lsp.Connection
    if (!lspConnection) {
      logger.warn('No LSP connection')
      return
    }
    await lspConnection.sendNotification(DidRequestRemovalImpactNotification.type, params)
  }
}
