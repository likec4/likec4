import type { LikeC4Langium } from '../common/LikeC4'
import { join } from 'node:path'
import { WithFileSystem, WithLikeC4ManualLayouts, WithUnstorageCache } from '@likec4/language-server/filesystem'
import {
  createLanguageServices as createCustomLanguageServices,
  NoFileSystem,
  NoLikeC4ManualLayouts,
  WithGraphviz,
} from '@likec4/language-server/module'
import { GraphvizWasmAdapter } from '@likec4/layouts'
import { GraphvizBinaryAdapter } from '@likec4/layouts/graphviz/binary'
import { rootLogger } from '@likec4/log'
import defu from 'defu'
import { isTruthy } from 'remeda'
import k from 'tinyrainbow'
import packageJson from '../../package.json' with { type: 'json' }

export type CreateLanguageServiceOptions = {
  /**
   * Whether to use the file system for the language service.
   * @default true
   */
  useFileSystem?: boolean

  /**
   * Whether to read manual layouts from the workspace.
   * @default true
   */
  manualLayouts?: boolean

  /**
   * Whether to watch for changes in the workspace.
   * @default false
   */
  watch?: boolean

  /**
   * Whether to use the `dot` binary for layouting or the WebAssembly version.
   * @default 'wasm'
   */
  graphviz?: 'wasm' | 'binary'

  /**
   * Cache directory for internal generated data (likeC4 views cache, etc.).
   * If not provided, cache will be stored in memory.
   */
  cacheDir?: string | undefined

  /**
   * Projects (by id) the consumer works with, see {@link WorkspaceSettings.includeProjects}
   */
  includeProjects?: ReadonlyArray<string> | undefined
}

export function createLanguageServices(
  opts?: CreateLanguageServiceOptions,
): LikeC4Langium {
  const logger = rootLogger.getChild('lang')

  const options = defu(
    opts,
    <CreateLanguageServiceOptions> {
      useFileSystem: true,
      manualLayouts: true,
      watch: false,
      graphviz: 'wasm',
    },
  )

  const useDotBin = options.graphviz === 'binary'

  logger.info(`${k.dim('layout')} ${useDotBin ? 'binary' : 'wasm'}`)

  const langium = createCustomLanguageServices(
    {
      ...NoFileSystem,
      ...NoLikeC4ManualLayouts,
      ...(options.useFileSystem && {
        ...WithFileSystem(options.watch),
        ...options.manualLayouts ? WithLikeC4ManualLayouts : NoLikeC4ManualLayouts,
      }),
      // Layouts depend on the version of LikeC4 and on Graphviz, but their keys have neither
      ...(isTruthy(options.cacheDir) &&
        WithUnstorageCache(join(options.cacheDir, `${packageJson.version}-${useDotBin ? 'binary' : 'wasm'}`))),
      ...WithGraphviz(useDotBin ? new GraphvizBinaryAdapter() : new GraphvizWasmAdapter()),
      workspaceSettings: {
        includeProjects: options.includeProjects,
      },
    },
  )
  return langium
}
