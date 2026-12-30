import type { DeploymentFqn, Fqn } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { inTab } from './project-tabs'

describe('inTab', () => {
  it.each([
    { element: 'cloud' as Fqn },
    { instance: 'prod.api' as DeploymentFqn },
    { deploymentNode: 'prod' as DeploymentFqn },
  ])('drops what the inspector is expanded on: %o', expanded => {
    const search = inTab('other')({ tab: 'abc', diff: 'v2', ...expanded })
    // as the URL has it: with no keys that are undefined
    expect(JSON.parse(JSON.stringify(search))).toEqual({ tab: 'other', diff: 'v2' })
  })
})
