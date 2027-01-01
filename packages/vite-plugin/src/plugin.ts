// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { ProjectId } from '@likec4/core/types'
import type { LikeC4, LikeC4LanguageServices } from '@likec4/language-services'
import type {
  Plugin,
  PluginOption,
} from 'vite'
import type { AIOptions, LikeC4VitePluginOptions } from './types'
import { existsSync } from 'node:fs'
import { fromWorkspace } from '@likec4/language-services/node'
import { loggable } from '@likec4/log'
import { limitFunction } from 'p-limit'
import { resolve } from 'pathe'
import { funnel, isBoolean, map, uniqueBy } from 'remeda'
import { detectAI } from './ai/detect-ai'
import { resolveAppOptions } from './app-options'
import { iconBundlePlugin } from './icon-bundle-plugin'
import { logger } from './logger'
import { enableOpenProjectInEditor } from './openProjectInEditor'
import { codeHash, codeHashMeta, hasOutdatedModule, isModuleImported, reloadModuleInEnvironments } from './reloadModule'
import { enablePluginRPC } from './rpc'
import { firstValidationError } from './validationError'
import {
  type ProjectVirtualModule,
  type SharedVirtualModuleOptions,
  type VirtualModule,
  type VirtualModuleLoadResult,
  indexByName,
  k,
  parseModuleId,
  toVirtualId,
} from './virtuals/_shared'
import { createAppConfigModule } from './virtuals/app-config'
import { customizationModule } from './virtuals/customization'
import { d2Module, projectD2Module } from './virtuals/d2'
import { diffsModule, projectDiffsModule } from './virtuals/diffs'
import { dotModule, projectDotSourcesModule } from './virtuals/dot'
import { drawioModule, projectDrawioModule } from './virtuals/drawio'
import { iconsModule, projectIconsModule } from './virtuals/icons'
import { mmdModule, projectMmdSourcesModule } from './virtuals/mmd'
import { modelModule, projectModelModule } from './virtuals/model'
import { projectsModule } from './virtuals/projects'
import { projectsOverviewModule } from './virtuals/projectsOverview'
import { projectPumlModule, pumlModule } from './virtuals/puml'
import { projectReactModule, singleProjectReactModule } from './virtuals/react'
import { rpcModule } from './virtuals/rpc'
import { singleProjectModule } from './virtuals/single-project'
import { projectWebcomponentsModule } from './virtuals/webcomponents'

export type { AIOptions, LikeC4VitePluginOptions }
/**
 * Virtual modules per LikeC4 project, imported as `likec4:<name>/<projectId>`
 */
const projectVirtuals = indexByName<ProjectVirtualModule>([
  projectModelModule,
  projectDiffsModule,
  projectIconsModule,
  projectD2Module,
  projectDotSourcesModule,
  projectMmdSourcesModule,
  projectPumlModule,
  projectDrawioModule,
  projectReactModule,
  projectWebcomponentsModule,
])

/**
 * Global virtual modules, imported as `likec4:<name>`.
 * Hot updates are sent in this order.
 */
const globalVirtuals: ReadonlyArray<VirtualModule> = [
  modelModule,
  singleProjectModule,
  singleProjectReactModule,
  diffsModule,
  d2Module,
  dotModule,
  mmdModule,
  pumlModule,
  drawioModule,
  iconsModule,
  rpcModule,
  customizationModule,
  // After the modules that load data by project id: the app asks them about a new project as soon as it is listed
  projectsModule,
  projectsOverviewModule,
]

const VITE_PLUGIN_LIKEC4 = 'vite-plugin-likec4'

export function LikeC4VitePlugin({
  environments,
  appConfig,
  title,
  theme,
  useHashHistory,
  webcomponentPrefix,
  customization,
  projectsOverview,
  ai: _ai = 'auto',
  tryNext,
  ...pluginOpts
}: LikeC4VitePluginOptions): PluginOption {
  const appOptions = resolveAppOptions({
    title,
    theme,
    useHashHistory,
    webcomponentPrefix,
    customization,
    projectsOverview,
    tryNext,
  }, appConfig)

  let likec4: LikeC4LanguageServices
  /**
   * LikeC4 instance, if available (not provided with deprecated `languageServices` option).
   * Defines the projects the plugin works with.
   */
  let instance: LikeC4 | undefined
  let assetsDir: string
  let customizationFile: string | undefined
  let rpcEnabled = false
  let openInEditor = pluginOpts.openInEditor ?? true
  let ai: AIOptions | undefined = undefined

  const virtuals = indexByName([
    ...globalVirtuals,
    createAppConfigModule(appOptions),
  ])

  const initAI = async () => {
    if (isBoolean(_ai)) {
      throw new Error(
        'Invalid AI configuration: true is not allowed, use an object with adapter configuration or false to disable AI',
      )
    }
    if (_ai === 'disabled') {
      return undefined
    }
    if (_ai === 'auto') {
      return await detectAI()
    }
    return _ai
  }

  /**
   * Helper function to merge shared options with module-specific options
   */
  function moduleopts<T>(
    value: Omit<T, keyof SharedVirtualModuleOptions> & Partial<Record<keyof SharedVirtualModuleOptions, never>>,
  ): SharedVirtualModuleOptions & T {
    const isAIAvailable = !!ai
    return {
      rpcEnabled,
      openInEditor,
      isAIAvailable,
      ai,
      assetsDir,
      customizationFile,
      likec4,
      logger,
      projectsOverview: appOptions.projectsOverview,
      ...value,
    }
  }

  const disposables: (() => Promise<void> | void)[] = []
  type Disposable = { dispose: () => void } | (() => void)
  const disposeOnStop = (...disposablesToAdd: Disposable[]) => {
    disposables.push(
      ...disposablesToAdd.map((d) => {
        if ('dispose' in d) {
          return () => d.dispose()
        }
        return () => d()
      }),
    )
  }

  /**
   * Whether the plugin works with the project, see {@link LikeC4VitePluginOptions.includeProjects}.
   * Not limited with the deprecated `languageServices` option.
   */
  function isProjectIncluded(projectId: ProjectId): boolean {
    if (!instance) {
      return true
    }
    try {
      // Same check as in `generate`. Not `instance.projects()`: it misses projects without own documents
      instance.ensureProjectId(projectId)
      return true
    } catch {
      return false
    }
  }

  /**
   * Generates code of the virtual module by its resolved id
   */
  async function generate(id: string): Promise<VirtualModuleLoadResult | null> {
    const parsed = parseModuleId(id)
    if (!parsed) {
      return null
    }
    const { name, projectId } = parsed

    // Project scoped virtual modules
    if (projectId) {
      const module = projectVirtuals.get(name)
      if (!module) {
        return null
      }
      return await module.load(
        moduleopts({ project: likec4.project(instance?.ensureProjectId(projectId) ?? projectId) }),
      )
    }

    // Global virtual modules
    const module = virtuals.get(name)
    if (!module) {
      return null
    }
    // Only projects with documents, or the fallback default project if the workspace is empty
    // (modules like `likec4:app-config` must still load)
    return await module.load(moduleopts({ projects: listProjects() }))
  }

  function listProjects() {
    const projects = instance
      ? map(instance.projects(), id => likec4.project(id))
      : likec4.projects()
    // Documents outside of any project belong to `default`, which resolves to the only project of the workspace
    return uniqueBy(projects, p => p.id)
  }

  /**
   * Dev server only: results generated while checking for changes,
   * served by the next `load` instead of generating again.
   *
   * `epoch` is the model generation the result was built from. A newer
   * {@link LikeC4.onModelUpdate} makes the result stale: `load` regenerates
   * instead of serving an update that finished after a newer one.
   */
  const pendingResults = new Map<string, { result: VirtualModuleLoadResult; epoch: number }>()
  let modelEpoch = 0

  /**
   * Modules loaded at least once (even if the load failed).
   * Vite adds the targets of dynamic imports to the module graph before anything loads them,
   * so being imported does not mean being used: e.g. `likec4:dot/<projectId>` of a page that was never opened.
   */
  const requestedModules = new Set<string>()

  const mainPlugin: Plugin = {
    name: VITE_PLUGIN_LIKEC4,

    sharedDuringBuild: true,

    applyToEnvironment(env) {
      return environments ? environments.includes(env.name) : true
    },

    async configResolved(config) {
      const isDev = rpcEnabled = config.command === 'serve'

      // Disable open-in-editor in build mode
      if (config.command === 'build') {
        openInEditor = false
      }

      if (appOptions.customization) {
        customizationFile = resolve(config.root, appOptions.customization)
        if (!existsSync(customizationFile)) {
          throw new Error(`LikeC4 customization file not found: ${customizationFile}`)
        }
      }

      if (pluginOpts.likec4) {
        instance = pluginOpts.likec4
        likec4 = instance.languageServices
      } else if (pluginOpts.languageServices) {
        likec4 = pluginOpts.languageServices
      } else {
        let cacheDir = pluginOpts.cacheDir
        if (cacheDir === undefined && config.cacheDir) {
          cacheDir = resolve(config.cacheDir, 'likec4-cache')
        }
        const watch = isDev && (pluginOpts.watch ?? true)

        instance = await fromWorkspace(pluginOpts.workspace ?? config.root, {
          includeProjects: pluginOpts.includeProjects,
          manualLayouts: true,
          graphviz: pluginOpts.graphviz ?? 'wasm',
          configureLogger: 'console',
          logLevel: pluginOpts.logLevel ?? 'warning',
          printErrors: pluginOpts.printErrors ?? true,
          throwIfInvalid: pluginOpts.throwIfInvalid ?? false,
          watch,
          cacheDir: cacheDir ?? undefined,
        })
        // Dispose only the watching instance (dev server).
        // During a build the plugin is shared between environments (`sharedDuringBuild`),
        // and `buildEnd` runs per environment, so the instance must outlive the first one.
        if (watch) {
          disposeOnStop(instance)
        }

        likec4 = instance.languageServices
      }
      assetsDir = likec4.workspaceUri.fsPath

      // Initialize AI only if RPC is enabled
      if (rpcEnabled) {
        ai = await initAI()
      }
    },

    resolveId: {
      filter: {
        // Resolved ids are matched too, as plugins may inject self-imports (e.g. react-refresh)
        id: /^\0?likec4:/,
      },
      handler(id) {
        const parsed = parseModuleId(id)
        if (!parsed) {
          return
        }
        const { name, projectId } = parsed
        const registry = projectId ? projectVirtuals : virtuals
        if (!registry.has(name)) {
          return
        }
        return {
          id: toVirtualId(name, projectId),
        }
      },
    },

    load: {
      filter: {
        id: /^\0likec4:/,
      },
      async handler(id) {
        requestedModules.add(id)
        const pending = pendingResults.get(id)
        if (pending) {
          pendingResults.delete(id)
        }
        let result: VirtualModuleLoadResult | undefined
        if (pending && pending.epoch === modelEpoch) {
          result = pending.result
        } else {
          // A model update during generate() makes that result stale. Retry while the epoch moves.
          for (let attempt = 0; attempt < 4; attempt++) {
            const epoch = modelEpoch
            result = await generate(id) ?? undefined
            if (!result || epoch === modelEpoch) {
              break
            }
          }
        }
        if (!result) {
          return null
        }
        if (rpcEnabled) {
          // The hash of the served code is kept in the module graph of the environment,
          // HMR skips environments that already have the same code
          const code = codeOf(result)
          return {
            ...(typeof result === 'string' ? { code } : result),
            meta: codeHashMeta(code),
          }
        }
        return result
      },
    },

    configureServer: {
      async handler(server) {
        if (openInEditor) {
          enableOpenProjectInEditor(server, likec4)
        }
        if (rpcEnabled) {
          // Enable RPC via HMR
          enablePluginRPC.call(
            this,
            moduleopts({ server }),
          )

          if (ai) {
            logger.info(
              k.dim('enabling') + ' ' + k.magenta('AI Chat'),
            )
            const { enableAIServer } = await import('./ai/enableServer')
            enableAIServer.call(
              this,
              moduleopts({ server }),
            )
          }
        }
        // Call when server is ready
        return () => {
          const hotChannel = server.hot

          /**
           * Reloads the module in every environment that imports it,
           * but only where the served code differs from the generated one
           * @returns `false` if the model changed meanwhile, and the module has to be reloaded again
           */
          const reloadModule = async (id: string): Promise<boolean> => {
            // A module that was not requested yet is generated when it is
            if (!requestedModules.has(id) || !isModuleImported(server, id)) {
              return true
            }
            const epoch = modelEpoch
            try {
              const result = await generate(id)
              if (!result || epoch !== modelEpoch) {
                pendingResults.delete(id)
                return epoch === modelEpoch
              }
              const hash = codeHash(codeOf(result))
              if (!hasOutdatedModule(server, id, hash)) {
                // drop the result of a change that was reverted before the module was loaded
                pendingResults.delete(id)
                logger.trace(k.dim('unchanged ') + id.slice(1))
                return true
              }
              pendingResults.set(id, { result, epoch })
              await reloadModuleInEnvironments(server, id, hash)
              return true
            } catch (err) {
              pendingResults.delete(id)
              logger.error(loggable(err))
              return epoch === modelEpoch
            }
          }

          const hasErrors = () => {
            // errors of the projects excluded by `includeProjects` do not block hot reload
            const err = firstValidationError(instance ?? likec4)
            if (!err) {
              return false
            }
            try {
              hotChannel.send({ type: 'error', err })
              logger.trace(
                k.dim('sent LikeC4ValidationError'),
              )
            } catch (err) {
              logger.error(loggable(err))
            }
            return true
          }

          // Updates not yet applied: kept while the workspace has validation errors, or if the model changes
          // during the reload. The next event may be about another project, so it does not cover them.
          let isProjectsListOutdated = false
          const outdatedProjects = new Set<ProjectId>()
          let isWorkspaceOutdated = false
          let isStopped = false

          // Only projects with documents are listed, so a change in a document may add or remove a project
          // without `onProjectsUpdate`, e.g. the first document of a project
          const projectsKey = () => listProjects().map(p => p.id).join('\n')
          let listedProjects = projectsKey()

          /**
           * Global modules, except the ones made from the models, see `reloadWorkspaceModules`
           */
          const reloadProjectsList = async () => {
            isProjectsListOutdated = false
            listedProjects = projectsKey()
            logger.trace(
              k.dim('onProjectsUpdate - change detected'),
            )
            for (const module of virtuals.values()) {
              if (module.hmr && !module.usesModels && !await reloadModule(toVirtualId(module.name))) {
                isProjectsListOutdated = true
              }
            }
          }

          const reloadProject = async (projectId: ProjectId) => {
            outdatedProjects.delete(projectId)
            logger.trace(
              k.dim('onModelParsed project') + ' ' + k.cyan(projectId),
            )
            for (const module of projectVirtuals.values()) {
              if (module.hmr && !await reloadModule(toVirtualId(module.name, projectId))) {
                outdatedProjects.add(projectId)
              }
            }
          }

          /**
           * Global modules made from the models of all projects: outdated after any change
           */
          const reloadWorkspaceModules = async () => {
            isWorkspaceOutdated = false
            for (const module of virtuals.values()) {
              if (module.hmr && module.usesModels && !await reloadModule(toVirtualId(module.name))) {
                isWorkspaceOutdated = true
              }
            }
          }

          // One at a time: a reload may take longer than the pause between two changes
          const reloadOutdated = limitFunction(async () => {
            if (isStopped || hasErrors()) {
              return
            }
            if (isProjectsListOutdated || listedProjects !== projectsKey()) {
              await reloadProjectsList()
            }
            for (const projectId of [...outdatedProjects]) {
              await reloadProject(projectId)
            }
            if (isWorkspaceOutdated) {
              await reloadWorkspaceModules()
            }
            if (isProjectsListOutdated || outdatedProjects.size > 0 || isWorkspaceOutdated) {
              scheduleReload()
            }
          }, { concurrency: 1 })

          const scheduleReload = batched(reloadOutdated)

          disposeOnStop(
            () => {
              isStopped = true
            },
            likec4.projectsManager.onProjectsUpdate(() => {
              modelEpoch++
              isProjectsListOutdated = true
              isWorkspaceOutdated = true
              scheduleReload()
            }),
            likec4.builder.onModelParsed((projectId) => {
              // A change in an excluded project is also reported for the projects that import from it
              if (!isProjectIncluded(projectId)) {
                return
              }
              modelEpoch++
              outdatedProjects.add(projectId)
              isWorkspaceOutdated = true
              scheduleReload()
            }),
          )
        }
      },
    },

    async buildEnd() {
      // splice empties the list, so disposables added while disposing are kept for the next run
      for (const disposable of disposables.splice(0)) {
        try {
          await disposable()
        } catch (error) {
          logger.error(loggable(error))
        }
      }
    },
  }

  return [
    iconBundlePlugin({
      environments: environments ? [environments].flat() : undefined,
      workspace: pluginOpts.workspace ?? pluginOpts.likec4?.workspace ?? pluginOpts.languageServices?.workspacePath,
    }),
    mainPlugin,
  ]
}

/**
 * Batches the calls that come close to each other into one
 */
function batched(callback: () => Promise<void>): () => void {
  return funnel(
    () => {
      callback().catch((error) => {
        logger.error(loggable(error))
      })
    },
    {
      triggerAt: 'end',
      minQuietPeriodMs: 50,
      maxBurstDurationMs: 300,
    },
  ).call
}

function codeOf(result: VirtualModuleLoadResult): string {
  return typeof result === 'string' ? result : result.code
}
