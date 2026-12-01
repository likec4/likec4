import {
  createBrowserHistory,
  createHashHistory,
  createRouter as createTanstackRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { basepath, isDevelopment, useHashHistory } from 'likec4:app-config'
import { $projects, isSingleProject } from 'likec4:projects'
import { NotFound } from './components/NotFound'
import { rewriteSingleProjectInput, rewriteSingleProjectOutput } from './rewrite-single-project'
import { routeTree } from './routeTree.gen'

type RouteTree = typeof routeTree

// Snapshot once at router create; HMR 1↔2 project count changes are ignored.
const firstProjectId = $projects.get()[0].id
const rewriteOptions = {
  enabled: isSingleProject,
  firstProjectId,
}

const router = createTanstackRouter<RouteTree, 'always', true>({
  routeTree,
  context: {
    projectId: firstProjectId,
    $projects,
  },
  basepath,
  scrollRestoration: true,
  trailingSlash: 'always',
  defaultViewTransition: false,
  history: useHashHistory ? createHashHistory() : createBrowserHistory(),
  defaultStaleTime: isDevelopment ? 100 : Infinity,
  defaultNotFoundComponent: () => {
    return <NotFound />
  },
  ...(isSingleProject
    ? {
      rewrite: {
        input: ({ url }: { url: URL }) => rewriteSingleProjectInput(url, rewriteOptions),
        output: ({ url }: { url: URL }) => rewriteSingleProjectOutput(url, rewriteOptions),
      },
    }
    : {}),
})

declare module '@tanstack/react-router' {
  export interface Register {
    router: typeof router
  }
}

export function Routes() {
  return <RouterProvider router={router} />
}
