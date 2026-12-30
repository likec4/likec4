import type { NonEmptyArray } from '@likec4/core'
import type { ProjectId } from '@likec4/core/types'
import type { LikeC4LanguageServices } from '@likec4/language-services'
import type { Plugin, ViteDevServer } from 'vite'
import type { ProjectData } from '../virtuals/_shared'
import { loggable } from '@likec4/log'
import { limitFunction } from 'p-limit'
import { normalize } from 'pathe'
import { batchProjects } from '../batch-projects'
import { logger as mainLogger } from '../logger'
import {
  codeHash,
  codeHashMeta,
  hasOutdatedModule,
  loadedModuleIds,
  reloadModuleInEnvironments,
} from '../reloadModule'
import { k, parseModuleId, toVirtualId } from '../virtuals/_shared'
import { docCode, docLoadersCode, docsContentModule, docsIndexCode, docsModule, parseDocPath } from './modules'

const logger = mainLogger.getChild('docs')

export interface DocsPluginOptions {
  environments: string[] | undefined
  /**
   * The language services belong to the main plugin, which starts them in `configResolved`.
   * Vite runs these hooks of all plugins at once, so nothing here may be called before `load` or `configureServer`
   */
  likec4: () => LikeC4LanguageServices
  project: (id: ProjectId) => ProjectData
  projects: () => NonEmptyArray<ProjectData>
  /**
   * The model has errors: what is on the screen stays until they are fixed
   */
  hasErrors: () => boolean
}

/**
 * Markdown docs of the projects: the modules `likec4:docs`, `likec4:docs-content` and `likec4:doc`
 */
export function docsPlugin({ environments, likec4, project, projects, hasErrors }: DocsPluginOptions): Plugin {
  /**
   * Images of the opened docs, also those that have no file yet.
   * The language services do not follow them, so Vite does
   */
  const images = new Set<string>()
  let watcher: ViteDevServer['watcher'] | undefined

  const watchImage = (file: string) => {
    if (watcher && !images.has(file)) {
      images.add(file)
      watcher.add(file)
    }
  }

  const generate = async (id: string): Promise<string | null> => {
    const parsed = parseModuleId(id)
    switch (parsed?.name) {
      case 'docs':
        return parsed.projectId
          ? await docsIndexCode(likec4().docs, project(parsed.projectId).id)
          : (await docsModule.load({ projects: projects() })).code
      case 'docs-content':
        return parsed.projectId
          ? await docLoadersCode(likec4().docs, project(parsed.projectId).id)
          : (await docsContentModule.load({ projects: projects() })).code
      case 'doc': {
        const path = parsed.projectId && parseDocPath(parsed.projectId)
        return path ? await docCode(likec4().docs, project(path.projectId), path.doc, watchImage) : null
      }
      default:
        return null
    }
  }

  const disposables: Array<() => void> = []

  return {
    name: 'likec4:docs',

    sharedDuringBuild: true,

    applyToEnvironment(env) {
      return environments ? environments.includes(env.name) : true
    },

    resolveId: {
      filter: {
        // Resolved ids are matched too, as plugins may inject self-imports
        id: /^\0?likec4:(?:docs|docs-content|doc)(?:[/.]|$)/,
      },
      handler(id) {
        const parsed = parseModuleId(id)
        return parsed && toVirtualId(parsed.name, parsed.projectId)
      },
    },

    load: {
      filter: {
        id: /^\0likec4:(?:docs|docs-content|doc)[/.]/,
      },
      async handler(id) {
        const code = await generate(id)
        if (code === null) {
          return null
        }
        logger.info(k.dim('generating') + ' ' + k.magenta(id.slice(1)))
        return {
          code,
          moduleType: 'js',
          // HMR skips environments that already have the same code
          meta: codeHashMeta(code),
        }
      },
    },

    configureServer(server) {
      watcher = server.watcher
      // Call when server is ready
      return () => {
        const reload = async (id: string) => {
          try {
            const code = await generate(id)
            const hash = code !== null && codeHash(code)
            if (hash && hasOutdatedModule(server, id, hash)) {
              await reloadModuleInEnvironments(server, id, hash)
            }
          } catch (err) {
            logger.error(loggable(err))
          }
        }

        /**
         * A doc depends on the others too, on which there are to link to.
         * All that is loaded is generated again, only what changed is sent to the browser
         */
        const reloadProjects = limitFunction(async (changed: ReadonlySet<ProjectId>) => {
          if (hasErrors()) {
            return
          }
          for (const name of ['docs', 'docs-content', 'doc']) {
            for (const id of loadedModuleIds(server, name)) {
              const path = parseModuleId(id)?.projectId
              const projectId = name === 'doc' && path ? parseDocPath(path)?.projectId : path
              // without a project it is the list of the projects
              if (!projectId || changed.has(projectId)) {
                await reload(id)
              }
            }
          }
        }, { concurrency: 1 })

        const onChange = batchProjects(reloadProjects)
        // Vite reloads an image that is changed. One that is added or deleted changes the doc
        const onImage = (file: string) => {
          if (images.has(normalize(file))) {
            projects().forEach(p => onChange(p.id))
          }
        }
        server.watcher.on('add', onImage).on('unlink', onImage)

        const services = likec4()
        const subscriptions = [
          services.docs.onDocsUpdate(onChange),
          // links are resolved against the model
          services.builder.onModelParsed(onChange),
          services.projectsManager.onProjectsUpdate(() => projects().forEach(p => onChange(p.id))),
        ]
        disposables.push(
          () => reloadProjects.clearQueue(),
          () => server.watcher.off('add', onImage).off('unlink', onImage),
          ...subscriptions.map(s => () => s.dispose()),
        )
      }
    },

    buildEnd() {
      for (const dispose of disposables.splice(0)) {
        dispose()
      }
    },
  }
}
