import type { Rolldown } from 'vite'

/**
 * Chunks of the code that changes only with the version of LikeC4.
 *
 * The entry chunk has the hashes of the model chunks inside, so it changes with every change of the model.
 * Without the groups it also contains all libraries, and browsers download them again after each deploy.
 *
 * - A group takes the dependencies of its modules too, except the ones taken by a group with a higher priority.
 *   So the priorities go from the libraries to the diagram, otherwise React ends up in the chunk of Mantine.
 * - Groups list the packages by name. The installed `likec4` is in `node_modules` itself, as are the icons,
 *   which are loaded on demand; a group for all `node_modules` moves them to the first load.
 */
export const appChunkGroups: Rolldown.CodeSplittingGroup[] = [
  {
    name: 'react',
    test: /[\\/]node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
    priority: 60,
  },
  {
    name: 'motion',
    test: /[\\/]node_modules[\\/](?:motion|motion-dom|motion-utils|framer-motion)[\\/]/,
    priority: 50,
  },
  {
    name: 'mantine',
    test: /[\\/]node_modules[\\/](?:@mantine|@floating-ui)[\\/]/,
    priority: 40,
  },
  {
    name: 'libs',
    // `__app__/src/chunks` has the libraries bundled by the build of the app, see vite.config.ts
    test:
      /[\\/](?:node_modules[\\/](?:xstate|@xstate|immer|zod)[\\/]|__app__[\\/]src[\\/]chunks[\\/](?:@tanstack|@tabler-icons|vendor)\.mjs$)/,
    priority: 30,
  },
  {
    name: 'code-highlight',
    test: /[\\/]likec4[\\/]dist[\\/]core[\\/]chunks[\\/]markdown-to-html\.mjs$/,
    priority: 25,
    // The rest of the Markdown pipeline is in the first load
    includeDependenciesRecursively: false,
  },
  {
    name: 'likec4-core',
    test: /[\\/]likec4[\\/](?:dist[\\/](?:core|layouts)|styles)[\\/].+\.mjs$/,
    priority: 20,
  },
  {
    name: 'likec4-search',
    test: /[\\/]likec4[\\/]react[\\/]chunks[\\/]fuzzy-search\.mjs$/,
    priority: 15,
  },
  {
    name: 'likec4-diagram',
    test: /[\\/]likec4[\\/]react[\\/]index\.mjs$/,
    priority: 10,
  },
]
