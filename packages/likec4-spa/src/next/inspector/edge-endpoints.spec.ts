import { Builder } from '@likec4/core/builder'
import { describe, it } from 'vitest'
import { endpointElement, isNodeDirectEndpoint } from './edge-endpoints'

const model = Builder
  .specification({ elements: { el: {} }, deployments: { nd: {} } })
  .model(({ el }, _) =>
    _(
      el('cloud'),
      el('cloud.ui'),
      el('cloud.ui.dashboard'),
    )
  )
  .deployment(({ nd, instanceOf }, _) =>
    _(
      nd('prod').with(
        instanceOf('ui', 'cloud.ui'),
      ),
    )
  )
  .views(({ view, deploymentView, $include }, _) =>
    _(
      view('index', $include('cloud.ui')),
      deploymentView('prod', $include('prod.ui')),
    )
  )
  .toLikeC4Model()

const element = (id: string) => model.element(id as 'cloud')

const node = (view: 'index' | 'prod', id: string) => model.view(view).node(id as never)

const instance = model.deployment.instance('prod.ui')

// an element inside the instance: it has the id of the instance
const inside = model.deployment.deploymentRef({
  deployment: instance.id,
  element: element('cloud.ui.dashboard').id,
})

describe('isNodeDirectEndpoint', () => {
  it('is the element of the node, not one nested in it', ({ expect }) => {
    const ui = node('index', 'cloud.ui')
    expect(isNodeDirectEndpoint(ui, element('cloud.ui'))).toBe(true)
    expect(isNodeDirectEndpoint(ui, element('cloud.ui.dashboard'))).toBe(false)
  })

  it('is the instance of the node, or its element', ({ expect }) => {
    const ui = node('prod', 'prod.ui')
    expect(isNodeDirectEndpoint(ui, instance)).toBe(true)
    expect(isNodeDirectEndpoint(ui, element('cloud.ui'))).toBe(true)
  })

  it('is not an element inside the instance of the node', ({ expect }) => {
    expect(inside.id).toBe(instance.id)
    expect(isNodeDirectEndpoint(node('prod', 'prod.ui'), inside)).toBe(false)
  })
})

describe('endpointElement', () => {
  it('is the element of the model, none for a deployment node', ({ expect }) => {
    expect(endpointElement(element('cloud.ui'))).toBe('cloud.ui')
    expect(endpointElement(instance)).toBe('cloud.ui')
    expect(endpointElement(inside)).toBe('cloud.ui.dashboard')
    expect(endpointElement(model.deployment.node('prod'))).toBeNull()
  })
})
