import type { ProjectsOverviewOptions } from '@likec4/core/compute-view'
import { startDev } from '@likec4/spa/vite'
import k from 'tinyrainbow'
import { normalizePath } from 'vite'
import { appFromPackage } from '../../vite/app-from-package'
import { printServerUrls } from '../../vite/printServerUrls'
import { relativeToCwd } from '../../vite/utils'
import { initLikeC4 } from '../utils'

type HandlerParams = {
  /**
   * The directory where c4 files are located.
   */
  path: string
  useDotBin: boolean
  /**
   * Directory to keep computed layouts, in memory if not set
   */
  cacheDir?: string | undefined
  /**
   * base url the app is being served from
   * @default '/'
   */
  base?: string | undefined

  useHashHistory: boolean | undefined

  /**
   * Try the next version of the UI
   */
  tryNext?: boolean | undefined

  webcomponentPrefix: string

  /*
   * base title of the app pages
   */
  title: string | undefined

  /**
   * default color scheme of the app
   */
  theme?: 'light' | 'dark' | undefined

  /**
   * Absolute path to the file with UI customizations
   */
  customization?: string | undefined

  /**
   * Options of the projects overview from the app config
   */
  projectsOverview?: ProjectsOverviewOptions | undefined

  /**
   * The loaded app config, its changes require a restart
   */
  appConfigFile?: string | undefined

  /**
   * ip address of the network interface to listen on
   * @default 'localhost'
   */
  listen?: string | undefined

  /**
   * port number for the dev server
   * @default 5173
   */
  port?: number | undefined

  /**
   * Enable webcomponent build
   * @default true
   */
  enableWebcomponent?: boolean | undefined

  /**
   * Enable HMR
   * @default true
   */
  enableHMR?: boolean | undefined

  /**
   * port number for the HMR WebSocket server
   * @default auto-discovered from 24678-24690
   */
  hmrPort?: number | undefined

  /**
   * Optional user-provided directory whose files are copied to the dev server
   * (Vite publicDir).
   */
  userPublicDir?: string | undefined

  /**
   * Hostnames allowed to access the dev server (maps to Vite's
   * `server.allowedHosts`). When omitted, all hosts are allowed.
   * @see https://vite.dev/config/server-options#server-allowedhosts
   */
  allowedHosts?: string[] | undefined
}

/** Starts the LikeC4 dev server (Vite) for the given workspace path. */
export async function handler({
  path,
  useDotBin,
  cacheDir,
  webcomponentPrefix,
  title,
  theme,
  customization,
  projectsOverview,
  appConfigFile,
  useHashHistory,
  tryNext,
  enableWebcomponent = true,
  enableHMR = true,
  base,
  listen,
  port,
  hmrPort,
  userPublicDir,
  allowedHosts,
}: HandlerParams) {
  // Explicitly set NODE_ENV to development
  if (enableHMR) {
    process.env['NODE_ENV'] = 'development'
  }
  const languageServices = await initLikeC4({ path, useDotBin, cacheDir, watch: enableHMR })

  const server = await startDev({
    app: appFromPackage(),
    buildWebcomponent: enableWebcomponent,
    hmr: enableHMR,
    base,
    webcomponentPrefix,
    title,
    theme,
    customization,
    projectsOverview,
    likec4: languageServices,
    useHashHistory,
    tryNext,
    listen,
    port,
    hmrPort,
    userPublicDir,
    allowedHosts,
  })

  server.config.logger.clearScreen('info')
  printServerUrls(server)

  if (appConfigFile) {
    // The config is applied on start only
    const configFile = normalizePath(appConfigFile)
    server.watcher.add(appConfigFile)
    server.watcher.on('change', (file) => {
      if (normalizePath(file) === configFile) {
        server.config.logger.warn(k.yellow(`${relativeToCwd(appConfigFile)} changed, restart to apply`))
      }
    })
  }

  // if (!useOverview) {
  //   return
  // }
  // const views = await languageServices.diagrams()

  // if (hasAtLeast(views, 1)) {
  //   const logger = createLikeC4Logger('c4:export')
  //   const serverUrl = resolveServerUrl(server)
  //   if (!serverUrl) {
  //     logger.error('no preview server url')
  //     return
  //   }
  //   logger.info(k.cyan(`wait 5sec before generating previews`))
  //   await delay(5000)

  //   try {
  //     await exportViewsToPNG({
  //       serverUrl,
  //       logger,
  //       views,
  //       theme: 'light',
  //       output: likec4AssetsDir,
  //       outputType: 'flat',
  //     })

  //     await delay(1000)

  //     logger.info(k.yellow(`Note: changes in sources do not trigger preview updates, restart is required`))
  //   } catch (error) {
  //     logger.error(k.red('Failed to generate previews'))
  //     logger.error(error)
  //   }
  // } else {
  //   server.config.logger.warn('no views found, no previews generated')
  // }
}
