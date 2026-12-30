import type { DeploymentHit } from './model-search'
import { describe, expect, it } from 'vitest'
import { deploymentCaption } from './list-rows'

const hit = (of: Pick<DeploymentHit, 'kind' | 'element' | 'path'>): DeploymentHit => ({
  type: 'deployment',
  id: 'prod.eu.api' as DeploymentHit['id'],
  is: of.element ? 'instance' : 'deploymentNode',
  name: 'api',
  title: 'Shop API',
  summary: null,
  technology: null,
  color: 'primary',
  shape: 'rectangle',
  tags: [],
  metadata: {},
  ...of,
})

describe('deploymentCaption', () => {
  it('tells a deployed instance by its element, a deployment node by its kind, then the nodes they are in', () => {
    const element = { id: 'shop.api' as NonNullable<DeploymentHit['element']>['id'], title: 'Shop API' }
    expect(deploymentCaption(hit({ kind: 'component', element, path: ['Production', 'Europe'] })))
      .toBe('instance of Shop API · Production / Europe')
    expect(deploymentCaption(hit({ kind: 'zone', element: null, path: ['Production'] }))).toBe('zone · Production')
    // at the top of the deployment model
    expect(deploymentCaption(hit({ kind: 'environment', element: null, path: [] }))).toBe('environment')
  })
})
