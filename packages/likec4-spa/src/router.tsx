import {
  createBrowserHistory,
  createHashHistory,
  createRouter as createTanstackRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { basepath, isDevelopment, useHashHistory } from 'likec4:app-config'
import { $projects } from 'likec4:projects'
import { NotFound } from './components/NotFound'
import {
  type SingleProjectRewriteOptions,
  rewriteSingleProjectInput,
  rewriteSingleProjectOutput,
} from './rewrite-single-project'
import { routeTree } from './routeTree.gen'

type RouteTree = typeof routeTree

/**
 * Read on every rewrite: projects are added and removed while the dev server runs
 */
const rewriteOptions = (): SingleProjectRewriteOptions => {
  const projects = $projects.get()
  return {
    enabled: projects.length === 1,
    firstProjectId: projects[0].id,
  }
}

const router = createTanstackRouter<RouteTree, 'always', true>({
  routeTree,
  context: {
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
  rewrite: {
    input: ({ url }) => rewriteSingleProjectInput(url, rewriteOptions()),
    output: ({ url }) => rewriteSingleProjectOutput(url, rewriteOptions()),
  },
})

// Dev only: the public URL has the project id with several projects, and has not with a single one,
// so the URL of the open page changes with the number of projects
$projects.listen((projects, previous) => {
  const { location } = router.state
  if ((projects.length === 1) === (previous?.length === 1) || location.maskedLocation) {
    return
  }
  router.history.replace(
    router.buildLocation({ to: './', search: prev => prev, hash: true }).publicHref,
    location.state,
  )
})

declare module '@tanstack/react-router' {
  export interface Register {
    router: typeof router
  }
}

export function Routes() {
  return <RouterProvider router={router} />
}
