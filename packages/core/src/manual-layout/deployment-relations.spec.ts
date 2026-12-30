import type { LayoutedDeploymentView, ViewManualLayoutSnapshot } from '../types'
import { describe, expect, it } from 'vitest'
import { prepareFixtures } from './__test__/fixture'
import { applyManualLayout } from './applyManualLayout'
import { calcDriftsFromSnapshot } from './calcDriftsFromSnapshot'

describe('deployment relation custom properties', () => {
  it('auto-applies customized edge properties when the label still fits', () => {
    const { layouted } = prepareFixtures()
    const view: LayoutedDeploymentView = { ...layouted, _type: 'deployment' }
    const snapshot: ViewManualLayoutSnapshot<'deployment'> = structuredClone(view)
    const updated: LayoutedDeploymentView = {
      ...view,
      edges: view.edges.map(edge => ({
        ...edge,
        label: 'custom',
        color: 'red',
      })),
    }
    const manual = applyManualLayout(updated, snapshot)
    expect(manual.drifts).toBeUndefined()
    for (const edge of manual.edges) {
      expect(edge).toMatchObject({ label: 'custom', color: 'red' })
    }
    expect(calcDriftsFromSnapshot(updated, snapshot).drifts).toBeUndefined()
  })
})
