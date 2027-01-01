// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type {
  LikeC4ManualLayouts,
  ManualLayoutsSnapshot,
} from '../filesystem'
import type { LikeC4Services } from '../module'
import type { LikeC4DescriptionFiles } from './description-files/LikeC4DescriptionFiles'
import type { LastSeenArtifacts } from './last-seen-artifacts'
import type { LikeC4ModelParser } from './model-parser'
import {
  type UnknownComputed,
  type UnknownParsed,
  _stage,
  _type,
  GlobalFqn,
  ProjectId,
} from '@likec4/core'
import { computeView, withoutDiffOnlyReferences } from '@likec4/core/compute-view'
import { LikeC4Model } from '@likec4/core/model'
import * as c4 from '@likec4/core/types'
import { DefaultMap, LRUMap, objectHash, stringHash } from '@likec4/core/utils'
import { type Logger, loggable } from '@likec4/log'
import {
  type Cancellation,
  type LangiumDocument,
  type WorkspaceLock,
  Disposable,
  DocumentState,
  interruptAndCheck,
  SimpleCache,
  URI,
} from 'langium'
import {
  entries,
  filter,
  flatMap,
  hasAtLeast,
  identity,
  indexBy,
  isArray,
  isEmptyish,
  map,
  mapValues,
  pipe,
  piped,
  prop,
  unique,
  values,
} from 'remeda'
import { CancellationToken } from 'vscode-jsonrpc'
import { type ParsedLikeC4LangiumDocument, isLikeC4UserDocument } from '../ast'
import { logger as mainLogger } from '../logger'
import { AutoDispose, performanceMark } from '../utils'
import { assignNavigateTo } from '../view-utils'
import {
  type ExternalProjects,
  type LikeC4DocumentBuilder,
  type ProjectData,
  type ProjectsLookup,
  type ResolvedDependencyWithMeta,
  isExternalProjectId,
  ProjectsManager,
} from '../workspace'
import { type BuildModelData, buildModelData } from './builder/buildModel'

type ModelParsedListener = (projectId: ProjectId, docs: URI[]) => void

function isRequestedImportedElement(fqns: ReadonlySet<c4.Fqn>, element: c4.Element): boolean {
  for (const fqn of fqns) {
    if (element.id === fqn || element.id.startsWith(`${fqn}.`)) {
      return true
    }
  }
  return false
}

function importedElementTitles(imports: c4.ParsedLikeC4ModelData['imports']): ReadonlyMap<string, string> {
  const titles = new Map<string, string>()
  for (const [projectId, elements] of entries(imports)) {
    for (const element of elements) {
      titles.set(GlobalFqn(projectId, element.id), element.title)
    }
  }
  return titles
}

function withImportedScopedViewTitles(
  views: c4.ParsedLikeC4ModelData['views'],
  imports: c4.ParsedLikeC4ModelData['imports'],
): c4.ParsedLikeC4ModelData['views'] {
  const titles = importedElementTitles(imports)
  if (titles.size === 0) {
    return views
  }
  return mapValues(views, view => {
    if (view[_type] === 'element' && view.title === null && view.viewOf) {
      const title = titles.get(view.viewOf)
      if (title !== undefined) {
        return {
          ...view,
          title,
        }
      }
    }
    return view
  })
}

/**
 * Import name resolved by DependencyResolver, with the requested elements
 */
interface ResolvedImport {
  importName: c4.ProjectId
  fqns: ReadonlySet<c4.Fqn>
  resolved: ResolvedDependencyWithMeta
}

type ProjectDocuments =
  | {
    project: ProjectData
    hash: string
    docs: c4.NonEmptyArray<ParsedLikeC4LangiumDocument>
  }
  | {
    project: ProjectData
    hash: null
    docs?: never
  }

export interface LikeC4ModelBuilder extends Disposable {
  parseModel(
    projectId?: ProjectId | undefined,
    cancelToken?: Cancellation.CancellationToken,
  ): Promise<LikeC4Model<UnknownParsed> | null>
  unsafeSyncComputeModel(projectId: ProjectId): LikeC4Model<UnknownComputed>
  computeModel(
    projectId?: ProjectId | undefined,
    cancelToken?: Cancellation.CancellationToken,
  ): Promise<LikeC4Model<UnknownComputed>>
  onModelParsed(callback: ModelParsedListener): Disposable
  // rebuildProject(projectId?: c4.ProjectId | undefined): Promise<void>
  clearCache(): void
}

type Hashed<T> = { readonly hash: string; readonly value: T }

export class DefaultLikeC4ModelBuilder extends AutoDispose implements LikeC4ModelBuilder {
  private readonly projects: ProjectsManager
  private readonly projectsLookup: ProjectsLookup
  private readonly parser: LikeC4ModelParser
  private readonly listeners: ModelParsedListener[] = []
  private readonly cache: ProjectModelCache
  private readonly DocumentBuilder: LikeC4DocumentBuilder
  private readonly manualLayouts: LikeC4ManualLayouts
  private readonly descriptionFiles: LikeC4DescriptionFiles
  private readonly mutex: WorkspaceLock
  private readonly lastSeen: LastSeenArtifacts
  private readonly log: Logger

  constructor(protected services: LikeC4Services) {
    super(services.shared)
    this.log = mainLogger.getChild('builder')
    this.projects = services.shared.workspace.ProjectsManager
    this.projectsLookup = services.shared.workspace.ProjectsLookup
    this.parser = services.likec4.ModelParser
    this.DocumentBuilder = services.shared.workspace.DocumentBuilder
    this.mutex = services.shared.workspace.WorkspaceLock
    this.manualLayouts = services.shared.workspace.ManualLayouts
    this.descriptionFiles = services.likec4.DescriptionFiles
    this.lastSeen = services.likec4.LastSeen

    this.onDispose(
      this.cache = new ProjectModelCache(services),
      Disposable.create(() => {
        this.listeners.length = 0
      }),
      this.DocumentBuilder.onUpdate((_changed, deleted) => {
        if (deleted.length > 0) {
          this.notifyListeners(deleted)
        }
      }),
      services.shared.workspace.WorkspaceManager.onForceCleanCache(() => {
        this.clearCache()
      }),
      // Emit DidChangeModelNotification, that leads to incoming calls to computeModel
      this.manualLayouts.onManualLayoutUpdate(({ projectId }) => {
        this.notifyListeners(projectId)
      }),
      // A referenced description file changed. The build data of the project is already reset (see
      // `ProjectModelCache`; the hash of the model data includes the content of the files), but the
      // documents referencing the file have to be validated again: the validation reports a file that
      // cannot be read, and the parser drops a reference that is not valid.
      // Projects that import from it are reset as well (via buildData reset), and notified too
      this.descriptionFiles.onDescriptionFileUpdate((params) => {
        this.onDescriptionFileUpdate(params)
      }),
    )

    const filterValidatedDocs = piped(
      identity()<LangiumDocument[]>,
      filter(d => isLikeC4UserDocument(d) && !this.projectsLookup.isExternalDocument(d)),
      map(d => d.uri),
    )

    this.onDispose(
      this.DocumentBuilder.onBuildPhase(
        DocumentState.Validated,
        (docs, _cancelToken) => {
          const validated = filterValidatedDocs(docs)
          if (validated.length > 0) {
            this.notifyListeners(validated)
          }
        },
      ),
    )
    this.log.debug`created`
  }

  private onDescriptionFileUpdate({ projectId, docs }: { projectId: c4.ProjectId; docs: URI[] }) {
    this.mutex.write(async (token) => {
      // Documents are reset inside the write lock, as any other state change
      for (const uri of docs) {
        const doc = this.services.shared.workspace.LangiumDocuments.getDocument(uri)
        if (doc && doc.state >= DocumentState.Linked) {
          this.DocumentBuilder.resetToState(doc, DocumentState.ComputedScopes)
        }
      }
      // `update` rebuilds every document that is not validated: the ones reset above, and the ones
      // left behind by a build this write has cancelled (`build` would skip the latter).
      // It also validates them, with the same options as any other update
      await this.DocumentBuilder.update([], [], token)
    }).then(
      () => {
        for (const affected of [projectId, ...this.cache.importersOf(projectId)]) {
          this.notifyListeners(affected)
        }
      },
      error => {
        this.log.warn('Failed to update document builder', error)
      },
    )
  }

  private documentHash(doc: ParsedLikeC4LangiumDocument): string | null {
    const descriptionFilesHash = this.descriptionFiles.hashReferences(doc) ?? ''
    return stringHash(doc.likec4Parser.hash + descriptionFilesHash)
  }

  private projectDocuments(projectId: c4.ProjectId): ProjectDocuments {
    const project = this.projectsLookup.getProject(projectId)
    const result: ProjectDocuments = this.parser.documents(projectId).reduce(
      (acc, doc) => {
        if (acc === null) {
          return {
            project,
            hash: stringHash(project.hash + this.documentHash(doc)),
            docs: [doc],
          }
        }
        acc.hash = stringHash(acc.hash + this.documentHash(doc))
        acc.docs.push(doc)
        return acc
      },
      null as null | Extract<ProjectDocuments, { hash: string }>,
    ) ?? {
      project,
      hash: null,
    }
    return result
  }

  /**
   * STEP 1: Read model data from parsed documents
   *
   * WARNING:
   * This method is internal and should to be called only when all documents are known to be parsed.
   * Otherwise, the model may be incomplete.
   *
   * To avoid circular dependencies, we do not resolve imports here.
   */
  private buildModelData(projectId: c4.ProjectId): Hashed<BuildModelData | null> | null {
    return this.cache.buildModelData(
      projectId,
      () => {
        const projectCache = this.projectDocuments(projectId)
        return projectCache.hash === null ? null : projectCache
      },
      ({ project, docs }) => {
        try {
          return buildModelData(this.services, project, docs)
        } catch {
          return null
        }
      },
    )
  }

  /**
   * STEP 2: Parse model data and resolve imports
   *
   * To avoid circular dependencies, first we parse all documents and then we join them.
   *
   * Import names (as written in `from '…'`) are resolved with {@link DependencyResolver}:
   * elements are copied from the resolved project, and the import name stays the key of `imports`.
   * Cache dependencies are tracked by resolved project ids.
   */
  private parseAndResolveImports(projectId: c4.ProjectId): Hashed<c4.ParsedLikeC4ModelData> | null {
    const logger = this.log.getChild(projectId)
    const resolver = this.services.shared.workspace.DependencyResolver

    // Resolves import names, skips unknown names and conflicting self-imports
    const resolveImports = (imports: BuildModelData['imports']): ResolvedImport[] =>
      [...imports.associations()].flatMap(([importName, fqns]): ResolvedImport[] => {
        if (fqns.size === 0) {
          return []
        }
        const resolved = resolver.resolveWithMeta(projectId, importName)
        if (!resolved) {
          return []
        }
        const isOwnName = importName === projectId
        const isOwnProject = resolved.dependency.projectId === projectId
        // Self-import by the own name (without `dependencies` entry) is kept as before.
        // A `dependencies` entry pointing to the project itself, or named as the project, is not imported
        // (both are reported by the validation)
        if (isOwnName !== isOwnProject) {
          return []
        }
        return [{ importName, fqns, resolved }]
      })

    return this.cache.parsedWithImports<
      Hashed<{
        data: c4.ParsedLikeC4ModelData
        imports: c4.ParsedLikeC4ModelData['imports'] | null
        importedProjects: Record<c4.ProjectId, c4.ImportedProjectMeta>
      }>
    >(
      projectId,
      () => {
        const { hash, value } = this.buildModelData(projectId) ?? {}
        if (!hash || !value) {
          this.cache.setImports(projectId, [])
          return null
        }
        const resolvedImports = resolveImports(value.imports)
        // Track dependencies by resolved project ids, so that changes in imported projects invalidate this project
        this.cache.setImports(projectId, unique(resolvedImports.map(({ resolved }) => resolved.dependency.projectId)))
        if (resolvedImports.length === 0) {
          return { hash, value: { data: value.data, imports: null, importedProjects: {} } }
        }

        const imports: c4.ParsedLikeC4ModelData['imports'] = {}
        const importedProjects: Record<c4.ProjectId, c4.ImportedProjectMeta> = {}
        for (const { importName, fqns, resolved } of resolvedImports) {
          const anotherProject = this.buildModelData(resolved.dependency.projectId)?.value?.data
          if (!anotherProject) {
            continue
          }
          const imported = values(anotherProject.elements).filter(element => isRequestedImportedElement(fqns, element))
          if (hasAtLeast(imported, 1)) {
            // Keyed by the import name: internal ids of imported projects never appear in the model
            imports[importName] = imported
            importedProjects[importName] = resolved.meta
          }
        }

        if (isEmptyish(imports)) {
          return { hash, value: { data: value.data, imports: null, importedProjects: {} } }
        }
        return {
          // Metadata is part of the joined data, so it is part of the hash
          hash: stringHash(hash + objectHash(imports) + objectHash(importedProjects)),
          value: { data: value.data, imports, importedProjects },
        }
      },
      ({ value: { data, imports, importedProjects } }) => {
        if (!imports) {
          logger.trace(`unsafeSyncJoinedModelData: no imports`)
          return data
        }
        return ({
          ...data,
          imports,
          // Omitted when nothing is imported
          ...(hasAtLeast(Object.keys(importedProjects), 1) && { importedProjects }),
          views: withImportedScopedViewTitles(data.views, imports),
        })
      },
    )
  }

  /**
   * STEP 3: Create LikeC4Model.Parsed from parsed data
   *
   * We need it for further computing
   */
  private unsafeSyncParsedModel(projectId: c4.ProjectId): Hashed<LikeC4Model.Parsed> | null {
    return this.cache.parsedModel(
      projectId,
      () => this.parseAndResolveImports(projectId),
      ({ value }) => LikeC4Model.create(value),
    )
  }

  /**
   * STEP 4: Compute ComputedLikeC4ModelData from parsed model
   *
   * At this step we need to know if there are manual layouts.
   */
  private unsafeSyncComputeData(
    projectId: c4.ProjectId,
    manualLayouts: ManualLayoutsSnapshot | null = null,
  ): Hashed<c4.ComputedLikeC4ModelData> | null {
    const logger = this.log.getChild(projectId)
    return this.cache.computedData(
      projectId,
      () => {
        const parsedModel = this.unsafeSyncParsedModel(projectId)
        if (!parsedModel) {
          return null
        }
        const { hash, value } = parsedModel
        return {
          hash: manualLayouts ? stringHash(hash + manualLayouts.hash) : hash,
          parsedModel: value,
          manualLayouts,
        }
      },
      ({ manualLayouts, parsedModel }) => {
        const t0 = performanceMark()
        const views = [] as c4.ComputedView[]
        for (const view of values(parsedModel.$data.views)) {
          // Views scoped to an element added by a diff do not exist before the diff
          const sanitized = withoutDiffOnlyReferences(view, parsedModel.$data)
          if (!sanitized) {
            continue
          }
          const result = computeView(sanitized, parsedModel)
          if (!result.isSuccess) {
            logger.warn(loggable(result.error))
            continue
          }
          if (manualLayouts?.views[view.id]) {
            Object.assign(
              result.view,
              // satisfies enforces that the object has the property
              { hasManualLayout: true } satisfies Partial<c4.ComputedView>,
            )
          }
          views.push(result.view)
        }
        assignNavigateTo(views)
        logger.debug(`computeModel${manualLayouts ? ' with manual layouts' : ''}: {status} in ${t0.pretty}`, {
          status: 'completed',
        })
        return {
          ...parsedModel.$data,
          manualLayouts: { ...manualLayouts?.views },
          [_stage]: 'computed',
          views: indexBy(views, prop('id')),
        } as unknown as c4.ComputedLikeC4ModelData
      },
    )
  }

  /**
   * STEP 5: Compute LikeC4Model<UnknownComputed> from computed data
   *
   * WARNING:
   * This method is internal and should to be called only when all documents are known to be parsed.
   * Otherwise, the model may be incomplete.
   *
   * @internal
   */
  public unsafeSyncComputeModel(
    projectId: c4.ProjectId,
    manualLayouts: ManualLayoutsSnapshot | null = null,
  ): LikeC4Model<UnknownComputed> {
    // Reset latest computed data/model if manual layouts changed
    if (this.DocumentBuilder.currentPhase < DocumentState.Linked) {
      this.log.warn('Method called before linking, it is WRONG')
    }
    this.cache.of(projectId).useManualLayouts(manualLayouts)
    const computedModel = this.cache.computedModel(
      projectId,
      () => this.unsafeSyncComputeData(projectId, manualLayouts),
      ({ value }) => LikeC4Model.create(value),
    )
    if (computedModel) {
      return this.lastSeen.rememberModel(
        computedModel.value,
      )
    }
    return LikeC4Model.EMPTY.asComputed
  }

  /**
   * Returns parsed model of the project.
   * Waits until DocumentBuilder reaches {@link DocumentState.Linked} state.
   *
   * WARNING:
   * Do not await this method inside `DocumentBuilder.onBuildPhase` listeners
   * for {@link DocumentState.Linked} or earlier states.
   * Builder reaches the state only after all listeners are completed, this leads to a deadlock.
   */
  public async parseModel(
    projectId?: c4.ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<LikeC4Model<UnknownParsed>> {
    cancelToken ??= CancellationToken.None
    projectId = this.projects.ensureProjectId(projectId)
    const logger = this.log.getChild(projectId)
    if (this.DocumentBuilder.currentPhase < DocumentState.Linked) {
      logger.trace`parseModel: waiting for linked`
      await this.DocumentBuilder.waitUntil(DocumentState.Linked, cancelToken)
      logger.trace`parseModel: linked`
    }
    return await this.mutex.read(async () => {
      const parsedModel = this.unsafeSyncParsedModel(projectId)
      if (!parsedModel) {
        logger.debug`parseModel: returning EMPTY`
        return LikeC4Model.EMPTY.asParsed
      }
      return parsedModel.value
    })
  }

  public async computeModel(
    projectId?: c4.ProjectId | undefined,
    cancelToken?: CancellationToken,
  ): Promise<LikeC4Model<UnknownComputed>> {
    projectId = this.projects.ensureProjectId(projectId)
    const logger = this.log.getChild(projectId)
    const token = cancelToken ?? CancellationToken.None
    if (this.DocumentBuilder.currentPhase < DocumentState.Linked) {
      logger.trace`computeModel: waiting for linked`
      await this.DocumentBuilder.waitUntil(DocumentState.Linked, token)
      logger.trace`computeModel: linked`
    }
    return await this.mutex.read(async () => {
      await interruptAndCheck(token)
      const project = this.projectsLookup.getProject(projectId)
      const manualLayouts = await this.manualLayouts.read(project)
      const result = this.unsafeSyncComputeModel(projectId, manualLayouts)
      if (result === LikeC4Model.EMPTY && projectId !== ProjectsManager.DefaultProjectId) {
        logger.warn(`computeModel returned EMPTY`)
      }
      return result
    })
  }

  public onModelParsed(callback: ModelParsedListener): Disposable {
    this.listeners.push(callback)
    return Disposable.create(() => {
      const index = this.listeners.indexOf(callback)
      if (index >= 0) {
        this.listeners.splice(index, 1)
      }
    })
  }

  public clearCache(): void {
    this.log.debug(`clear all caches`)
    this.cache.clear()
  }

  private notifyListeners(docs: URI[]): void
  private notifyListeners(projectId: c4.ProjectId): void
  private notifyListeners(arg: URI[] | c4.ProjectId) {
    if (this.listeners.length === 0) {
      return
    }
    let groupedByProject: Array<[projectId: c4.ProjectId, docs: URI[]]>
    if (isArray(arg)) {
      const byProject = new DefaultMap<c4.ProjectId, URI[]>(() => [])
      for (const uri of arg) {
        for (const projectId of this.projectsLookup.projectIdsForDocument(uri)) {
          byProject.get(projectId).push(uri)
        }
      }
      groupedByProject = Array.from(byProject.entries())
    } else {
      groupedByProject = [
        [arg, []],
      ]
    }
    // External projects (internal ids) are not exposed to listeners
    groupedByProject = groupedByProject.filter(([projectId]) => !isExternalProjectId(projectId))
    // Copy listeners to avoid modification during iteration
    const listeners = this.listeners.slice()
    for (const listener of listeners) {
      for (const [projectId, docs] of groupedByProject) {
        try {
          listener(projectId, docs)
        } catch (e) {
          this.log.warn(loggable(e))
        }
      }
    }
  }
}

/**
 * Creates a cache with LRU eviction and optional reset callback.
 * - `find(key, create)` returns cached value if hash matches, otherwise creates and caches new value
 * - `reset()` clears the latest cache and calls the optional `onReset` callback
 */
function getOrCreate<V>(params: {
  logger: Logger
  capacity?: number
  onReset?: () => void
}) {
  const map = new LRUMap<string, Hashed<V>>(params.capacity ?? 10)

  let latest: Hashed<V> | undefined | null

  return {
    reset: () => {
      if (latest !== undefined) {
        params.logger.trace('reset latest')
        latest = undefined
      }
      params.onReset?.()
    },
    find: <K extends { hash: string }>(key: () => K | null, create: (key: K) => V): Hashed<V> | null => {
      if (latest !== undefined) {
        params.logger.trace('use latest')
        return latest
      }
      const arg = key()
      if (!arg) {
        return latest = null
      }
      let cached = map.get(arg.hash)
      if (!cached) {
        params.logger.trace('cache miss, create {hash} (cache size: {size})', {
          hash: arg.hash,
          size: map.size + 1,
        })
        cached = { hash: arg.hash, value: create(arg) }
        map.set(arg.hash, cached)
      } else {
        params.logger.trace('cache hit {hash} (cache size: {size})', {
          hash: arg.hash,
          size: map.size,
        })
      }
      return latest = cached
    },
  }
}

function createProjectCache(project: ProjectId, onBuildDataReset?: () => void) {
  const logger = mainLogger.getChild(['builder', project])
  const buildData = getOrCreate<BuildModelData | null>({
    logger: logger.getChild('buildData'),
    onReset: () => {
      joinedData.reset()
      onBuildDataReset?.()
    },
  })
  const joinedData = getOrCreate<c4.ParsedLikeC4ModelData>({
    logger: logger.getChild('joinedData'),
    onReset: () => {
      parsedModel.reset()
      computedData.reset()
    },
  })
  const parsedModel = getOrCreate<LikeC4Model.Parsed>({
    logger: logger.getChild('parsedModel'),
    onReset: () => {
      computedData.reset()
    },
  })
  const computedData = getOrCreate<c4.ComputedLikeC4ModelData>({
    logger: logger.getChild('computedData'),
    onReset: () => {
      computedModel.reset()
    },
  })
  const computedModel = getOrCreate<LikeC4Model.Computed>({
    logger: logger.getChild('computedModel'),
  })
  // Hash of manual layouts used for the latest computed data
  let manualLayoutsHash: string | null = null
  return {
    buildData,
    joinedData,
    computedData,
    parsedModel,
    computedModel,
    /**
     * Resets computed data (and model) if manual layouts differ from the ones used for the latest computed data
     */
    useManualLayouts: (manualLayouts: ManualLayoutsSnapshot | null) => {
      const hash = manualLayouts?.hash ?? null
      if (hash !== manualLayoutsHash) {
        manualLayoutsHash = hash
        computedData.reset()
      }
    },
    reset: () => {
      computedModel.reset()
      computedData.reset()
      parsedModel.reset()
      joinedData.reset()
      buildData.reset()
    },
  }
}

class ProjectModelCache extends SimpleCache<ProjectId, ReturnType<typeof createProjectCache>> {
  constructor(services: LikeC4Services) {
    super()

    const forEachProject = (doc: LangiumDocument | URI, callback: (project: ProjectId) => void) => {
      for (const projectId of services.shared.workspace.ProjectsLookup.projectIdsForDocument(doc)) {
        callback(projectId)
      }
    }

    this.onDispose(
      services.shared.workspace.DocumentBuilder.onDocumentPhase(DocumentState.Linked, async (doc) => {
        forEachProject(doc, (projectId) => {
          this.of(projectId).buildData.reset()
        })
      }),
    )
    this.onDispose(
      services.likec4.DescriptionFiles.onDescriptionFileUpdate(({ projectId }) => {
        this.of(projectId).buildData.reset()
      }),
    )
    this.onDispose(
      services.shared.workspace.ManualLayouts.onManualLayoutUpdate(({ projectId }) => {
        this.of(projectId).computedData.reset()
      }),
    )

    this.onDispose(
      // Model could be built between Linked and Validated phases, from parser without validation results
      services.likec4.ModelParser.onReparsedAfterValidation(({ doc }) => {
        forEachProject(doc, (projectId) => {
          this.of(projectId).buildData.reset()
        })
      }),
    )

    this.onDispose(
      services.shared.workspace.ExternalProjects.onDidChange(() => {
        this.removeUnregisteredExternal(services.shared.workspace.ExternalProjects)
      }),
    )

    this.onDispose(
      services.shared.workspace.DocumentBuilder.onUpdate((_changed, deleted) => {
        if (deleted.length > 0) { // react only on deleted documents
          const lookup = services.shared.workspace.ProjectsLookup
          const projects = unique(flatMap(deleted, uri => lookup.projectIdsForDocument(uri)))
          for (const project of projects) {
            if (isExternalProjectId(project)) {
              // Do not create cache entries for external projects, only reset existing ones
              if (this.has(project)) {
                this.of(project).reset()
              }
              continue
            }
            // Resets importers as well (via buildData reset)
            this.of(project).reset()
            // Imports are recorded again on next joinedData computation
            this.setImports(project, [])
          }
        }
      }),
    )
  }

  /**
   * Removes cache entries of external projects that are not registered anymore
   */
  private removeUnregisteredExternal(externalProjects: ExternalProjects): void {
    for (const id of this.cache.keys()) {
      if (isExternalProjectId(id) && !externalProjects.has(id)) {
        this.delete(id)
        this.importedBy.delete(id)
        for (const importers of this.importedBy.values()) {
          importers.delete(id)
        }
      }
    }
  }

  /**
   * Reverse dependency graph: project -> projects that import from it
   */
  private readonly importedBy = new Map<ProjectId, Set<ProjectId>>()

  public of(project: ProjectId) {
    return this.get(project, () => createProjectCache(project, () => this.resetImportedBy(project)))
  }

  /**
   * Records projects the given project imports from (replaces previously recorded)
   */
  setImports(project: ProjectId, importedProjects: Iterable<ProjectId>): void {
    for (const importers of this.importedBy.values()) {
      importers.delete(project)
    }
    for (const imported of importedProjects) {
      if (imported === project) {
        continue
      }
      let importers = this.importedBy.get(imported)
      if (!importers) {
        importers = new Set()
        this.importedBy.set(imported, importers)
      }
      importers.add(project)
    }
  }

  /**
   * Projects that (transitively) import from the given project
   */
  public importersOf(project: ProjectId): ProjectId[] {
    const visited = new Set<ProjectId>([project])
    const queue = [project]
    let next: ProjectId | undefined
    while ((next = queue.pop())) {
      for (const importer of this.importedBy.get(next) ?? []) {
        if (!visited.has(importer)) {
          visited.add(importer)
          queue.push(importer)
        }
      }
    }
    visited.delete(project)
    return [...visited]
  }

  /**
   * Resets joined data of projects that (transitively) import from the given project
   */
  private resetImportedBy(project: ProjectId): void {
    const visited = new Set<ProjectId>([project])
    const queue = [project]
    let next: ProjectId | undefined
    while ((next = queue.pop())) {
      for (const importer of this.importedBy.get(next) ?? []) {
        if (visited.has(importer)) {
          continue
        }
        visited.add(importer)
        queue.push(importer)
        this.of(importer).joinedData.reset()
      }
    }
  }

  override clear(): void {
    this.importedBy.clear()
    super.clear()
  }

  buildModelData<R extends { hash: string }>(
    project: ProjectId,
    gethash: () => R | null,
    create: (arg: R) => BuildModelData | null,
  ): Hashed<BuildModelData | null> | null {
    return this.of(project).buildData.find(gethash, create)
  }

  parsedWithImports<R extends { hash: string }>(
    project: ProjectId,
    hash: () => R | null,
    create: (arg: R) => c4.ParsedLikeC4ModelData,
  ): Hashed<c4.ParsedLikeC4ModelData> | null {
    return this.of(project).joinedData.find(hash, create)
  }

  parsedModel<R extends { hash: string }>(
    project: ProjectId,
    hash: () => R | null,
    create: (arg: R) => LikeC4Model.Parsed,
  ): Hashed<LikeC4Model.Parsed> | null {
    return this.of(project).parsedModel.find(hash, create)
  }

  computedData<R extends { hash: string }>(
    project: ProjectId,
    hash: () => R | null,
    create: (arg: R) => c4.ComputedLikeC4ModelData,
  ): Hashed<c4.ComputedLikeC4ModelData> | null {
    return this.of(project).computedData.find(hash, create)
  }

  computedModel<R extends { hash: string }>(
    project: ProjectId,
    hash: () => R | null,
    create: (arg: R) => LikeC4Model.Computed,
  ): Hashed<LikeC4Model.Computed> | null {
    return this.of(project).computedModel.find(hash, create)
  }
}
