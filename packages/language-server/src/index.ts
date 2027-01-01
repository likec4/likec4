import type { Connection } from 'vscode-languageserver'
import type { LikeC4Services, LikeC4SharedServices } from './module'
import { GraphvizWasmAdapter } from '@likec4/layouts'
import { GraphvizBinaryAdapter } from '@likec4/layouts/graphviz/binary'
import { defu } from 'defu'
import { startLanguageServer as startLanguim } from 'langium/lsp'
import { configureLanguageServerLogger } from './configureLogger'
import { WithFileSystem, WithUnstorageCache } from './filesystem/LikeC4FileSystem'
import { WithLikeC4ManualLayouts } from './filesystem/LikeC4ManualLayouts'
import { logger } from './logger'
import { createLanguageServices, WithGraphviz } from './module'
import { ConfigurableLayouter } from './views/ConfigurableLayouter'

export type * from './common-exports'

export {
  createLanguageServices,
  documentSourceUri,
  NoFileSystem,
  NoFileSystemWatcher,
  NoLikeC4ManualLayouts,
} from './common-exports'

export {
  configureLanguageServerLogger,
  type ConfigureLanguageServerLoggerOptions,
} from './configureLogger'

export {
  WithFileSystem,
  WithLikeC4ManualLayouts,
}

interface StartLanguageServerOptions {
  /**
   * The Language Server Protocol connection to use.
   */
  connection?: Connection
  /**
   * Whether to enable the file system watcher.
   * @default true
   */
  enableWatcher?: boolean

  /**
   * Whether to enable manual layouts, stored in json5 files.
   * @default true
   */
  enableManualLayouts?: boolean

  /**
   * Whether to use the `dot` binary for layouting or the WebAssembly version.
   * If {@link connection} is set, {@link ConfigurableLayouter} is started
   * and this option controls the default layouter implementation used by it.
   *
   * @default 'wasm'
   */
  graphviz?: 'wasm' | 'binary'

  /**
   * Directory to keep computed layouts, may be shared with other processes.
   * If not provided, they are kept in memory.
   */
  cacheDir?: string | undefined

  /**
   * Whether to configure the logger.
   *
   * - `false` - don't configure the logger
   * - `'console'` - configure the logger with console sink
   * - `'stderr'` - configure the logger with stderr sink
   *
   * @default false
   */
  configureLogger?: false | 'console' | 'stderr'
}

export function startLanguageServer(options?: StartLanguageServerOptions): {
  shared: LikeC4SharedServices
  likec4: LikeC4Services
} {
  const connection = options?.connection

  const opts = defu(options, {
    enableWatcher: true,
    enableManualLayouts: true,
    graphviz: 'wasm' as const,
    configureLogger: false,
  })

  if (opts.configureLogger !== false) {
    if (opts.configureLogger === 'stderr') {
      configureLanguageServerLogger({
        lspConnection: connection,
        enableTelemetry: false,
        useStdErr: true,
      })
    } else if (opts.configureLogger === 'console') {
      configureLanguageServerLogger({
        lspConnection: connection,
      })
    }
  }

  if (connection) {
    logger.info('Starting LikeC4 language server')
  } else {
    logger.warn('Starting LikeC4 language server (headless - no LSP connection)')
  }

  // Inject the shared services and language-specific services
  const services = createLanguageServices(
    {
      ...connection && { connection },
      ...WithFileSystem(opts.enableWatcher),
      ...opts.enableManualLayouts && WithLikeC4ManualLayouts,
      ...opts.cacheDir && WithUnstorageCache(opts.cacheDir),
      ...WithGraphviz(opts.graphviz === 'binary' ? new GraphvizBinaryAdapter() : new GraphvizWasmAdapter()),
    },
    connection
      ? {
        likec4: {
          ...ConfigurableLayouter.likec4,
        },
      }
      : undefined,
  )

  // Start the language server with the shared services
  startLanguim(services.shared)

  return services
}
