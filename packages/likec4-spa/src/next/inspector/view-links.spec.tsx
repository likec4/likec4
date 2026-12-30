import type { Fqn, ViewId } from '@likec4/core/types'
import type { ReactNode } from 'react'
import { Builder } from '@likec4/core/builder'
import { MantineProvider } from '@mantine/core'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { SectionViews } from './ElementInspector'
import { DeploymentViews } from './InstanceInspector'

// the links send to the tab only when clicked
vi.mock('../state/ctx', async importOriginal => ({
  ...await importOriginal<typeof import('../state/ctx')>(),
  useTab: () => ({ send: vi.fn() }),
}))

const model = Builder
  .specification({
    elements: ['system'],
    deployments: ['node'],
  })
  .model(({ system }, _) => _(system('cloud')))
  .deployment(({ node, instanceOf }, _) => _(node('prod').with(instanceOf('api', 'cloud'))))
  .views(({ view, deploymentView, $include, $rules }, _) =>
    _(
      view('index', $include('*')),
      deploymentView('deployed', $rules($include('prod'), $include('prod.*'))),
    )
  )
  .toLikeC4Model()

/** The `href`s of the content, rendered on the page of the `index` view with this search */
async function hrefs(content: () => ReactNode, expanded: string): Promise<string[]> {
  const root = createRootRoute()
  const project = createRoute({ getParentRoute: () => root, path: '/project/$projectId' })
  const view = createRoute({ getParentRoute: () => project, path: '/next/$viewId', component: content })
  const router = createRouter({
    routeTree: root.addChildren([project.addChildren([view])]),
    history: createMemoryHistory({ initialEntries: [`/project/shop/next/index/?tab=abc&diff=v2&${expanded}`] }),
    trailingSlash: 'always',
  })
  await router.load()
  const html = renderToString(
    <MantineProvider>
      <RouterProvider router={router as never} />
    </MantineProvider>,
  )
  return [...html.matchAll(/href="([^"]*)"/g)].map(([, href]) => href!.replaceAll('&amp;', '&'))
}

describe('links to the views in the expanded inspector', () => {
  it('lead from an element to the plain view', async () => {
    const fqn = 'cloud' as Fqn
    const index = { id: 'index' as ViewId, _type: 'element', title: 'Index', isOwn: false } as const
    expect(await hrefs(() => <SectionViews fqn={fqn} views={[index]} />, 'element=cloud'))
      .toEqual(['/project/shop/next/index/?tab=abc&diff=v2'])
  })

  it.each(
    [
      ['instance', 'prod.api'],
      ['deploymentNode', 'prod'],
    ] as const,
  )('lead from what ?%s= shows to the plain view', async (param, id) => {
    const of = model.deployment.element(id)
    expect(await hrefs(() => <DeploymentViews of={of} />, `${param}=${id}`))
      .toEqual(['/project/shop/next/deployed/?tab=abc&diff=v2'])
  })
})
