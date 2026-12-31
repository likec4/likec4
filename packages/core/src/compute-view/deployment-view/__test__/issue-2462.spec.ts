import { describe, it } from 'vitest'
import { Builder } from '../../../builder'
import { TestHelper } from './TestHelper'

// build runs on two hosts, and the one inside fox is closer to nexus
const builder = Builder.specification({
  elements: {
    service: {},
  },
  deployments: {
    host: {},
  },
})
  .model(({ service, rel }, _) =>
    _(
      service('nexus'),
      service('nexus.docker'),
      service('build'),
      service('test'),
      rel('build', 'nexus.docker'),
      rel('test', 'nexus.docker'),
    )
  )
  .deployment(({ host, instanceOf }, _) =>
    _(
      host('fox').with(
        host('infravm').with(
          instanceOf('nexus'),
        ),
        instanceOf('build', 'build'),
      ),
      host('mojito').with(
        instanceOf('build', 'build'),
        instanceOf('test'),
      ),
    )
  )

describe('issue 2462', () => {
  const t = TestHelper.from(builder)

  it('does not draw a relationship hidden by a closer instance to the parent of its target', () => {
    t.expectComputedView(
      t.$include('fox.infravm.*'),
      t.$include('fox.build'),
      t.$include('mojito.*'),
    ).toHaveEdges(
      'fox.build -> fox.infravm.nexus',
      'mojito.test -> fox.infravm.nexus',
    )
  })

  it('does not depend on the order of predicates', () => {
    t.expectComputedView(
      t.$include('fox.build'),
      t.$include('mojito.*'),
      t.$include('fox.infravm.*'),
    ).toHaveEdges(
      'fox.build -> fox.infravm.nexus',
      'mojito.test -> fox.infravm.nexus',
    )
  })

  it('keeps a connection to the parent of the target when it is included explicitly', () => {
    t.expectComputedView(
      t.$include('fox.infravm.*'),
      t.$include('fox.build'),
      t.$include('mojito.build -> fox.infravm'),
      t.$include('mojito.*'),
    ).toHaveEdges(
      'fox.build -> fox.infravm.nexus',
      'mojito.test -> fox.infravm.nexus',
      'mojito.build -> fox.infravm',
    )
  })
})
