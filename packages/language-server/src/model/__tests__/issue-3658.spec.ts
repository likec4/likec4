import { describe } from 'vitest'
import { test as it } from '../../test'

// Instances in ng and rds are not included, so backend -> db is lifted to ng -> rds
const model = `
specification {
  element actor
  element container
  element database
  deploymentNode environment
  deploymentNode region
  deploymentNode network
  deploymentNode nodegroup
  deploymentNode dbserver
  deploymentNode gateway
  deploymentNode external
  tag workload
  tag client
}
model {
  user = actor 'User'
  gw = container 'Gateway'
  backend = container 'Backend'
  db = database 'DB'
  user -> backend 'calls'
  user -> gw 'requests'
  gw -> backend 'forwards'
  backend -> db 'reads'
}
deployment {
  environment prod {
    external ext {
      user = instanceOf user {
        #client
      }
    }
    region r1 {
      gateway apigw {
        instanceOf gw
      }
      network net {
        nodegroup ng {
          backend = instanceOf backend {
            #workload
          }
        }
        dbserver rds {
          instanceOf db
        }
      }
    }
  }
}
views {
  deployment view include-visible-kind {
    include prod.ext.*, prod.r1.net.*
    include * -> * where target.kind is dbserver with { title 'JDBC' }
  }
  deployment view exclude-visible-kind {
    include prod.ext.*, prod.r1.net.*
    exclude * -> * where target.kind is dbserver
  }
  deployment view exclude-logical-kind {
    include prod.ext.*, prod.r1.net.*
    exclude * -> * where target.kind is container
  }
}
`

describe('issue 3658: where on a relationship drawn to a deployment node', () => {
  it('matches the deployment node in include, exclude and with', async ({ expect, t }) => {
    const { diagnostics } = await t.validate(model)
    expect(diagnostics).toHaveLength(0)
    const likec4 = await t.buildLikeC4Model()
    const edges = (viewId: string) =>
      [...likec4.view(viewId).edges()].map(e => `${e.source.id} -> ${e.target.id}: ${e.$edge.label}`)

    expect(edges('include-visible-kind')).toEqual([
      'prod.ext.user -> prod.r1.net.ng: calls',
      'prod.r1.net.ng -> prod.r1.net.rds: JDBC',
    ])
    expect(edges('exclude-visible-kind')).toEqual([
      'prod.ext.user -> prod.r1.net.ng: calls',
    ])
    // The kinds of the relationship endpoints still match
    expect(edges('exclude-logical-kind')).toEqual([
      'prod.r1.net.ng -> prod.r1.net.rds: reads',
    ])
  })
})
