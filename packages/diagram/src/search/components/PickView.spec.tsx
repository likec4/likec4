import type { DeploymentFqn, Fqn, RelationId } from '@likec4/core/types'
import type { ReactNode } from 'react'
import { Builder } from '@likec4/core/builder'
import { MantineProvider } from '@mantine/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LikeC4ModelContextProvider } from '../../context/LikeC4ModelContext'
import { type SearchContextValue, SearchContext } from '../SearchContext'
import { PickDeploymentView, PickRelationshipView, PickView } from './PickView'

const model = Builder
  .specification({
    elements: ['system'],
    deployments: ['env'],
  })
  .model(({ system, rel }, _) =>
    _(
      system('cloud'),
      system('mail'),
      rel('cloud', 'mail'),
    )
  )
  .deployment(({ env, instanceOf }, _) =>
    _(
      env('prod').with(
        instanceOf('cloud'),
      ),
    )
  )
  .views(({ view, deploymentView, $include }, _) =>
    _(
      view('index', $include('*')),
      deploymentView('production').with($include('prod'), $include('prod.**')),
    )
  )
  .toLikeC4Model()

const noop = () => {}

const searchContext: SearchContextValue = {
  searchValue: '',
  setSearchValue: noop,
  normalizedSearch: '',
  navigateTo: noop,
  openPickView: noop,
  openPickViewForDeployment: noop,
  openPickViewForRelationship: noop,
  closePickView: noop,
  pickViewFor: null,
  pickViewForDeployment: null,
  pickViewForRelationship: null,
  close: noop,
  currentViewId: null,
  openedWithSearch: null,
}

function render(dialog: ReactNode) {
  return renderToStaticMarkup(
    <MantineProvider>
      <LikeC4ModelContextProvider value={model}>
        <SearchContext.Provider value={searchContext}>
          <main>{dialog}</main>
        </SearchContext.Provider>
      </LikeC4ModelContextProvider>
    </MantineProvider>,
  )
}

const pickers = {
  element: (id: string) => <PickView elementFqn={id as Fqn} />,
  deployment: (id: string) => <PickDeploymentView deploymentFqn={id as DeploymentFqn} />,
  relationship: (id: string) => <PickRelationshipView relationId={id as RelationId} />,
}
const relationId = [...model.relationships()][0]!.id

describe('view pickers of the search', () => {
  it.each(
    [
      { kind: 'element', id: 'cloud', viewId: 'index' },
      { kind: 'deployment', id: 'prod', viewId: 'production' },
      { kind: 'relationship', id: relationId, viewId: 'index' },
    ] as const,
  )('$kind picker lists the views', ({ kind, id, viewId }) => {
    expect(render(pickers[kind](id))).toContain(`data-likec4-view="${viewId}"`)
  })

  it.each(['element', 'deployment', 'relationship'] as const)(
    '%s picker renders nothing when its item is no longer in the model',
    (kind) => {
      expect(render(pickers[kind]('removed'))).toContain('<main></main>')
    },
  )
})
