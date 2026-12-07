import { describe, it } from 'vitest'
import { createTestServices } from '../../test'

const spec = `
  specification {
    element queue {
      metadata {
        module 'terraform-aws-sqs'
        tier 'standard'
      }
    }
    element service
  }
`

describe('LikeC4ModelBuilder - metadata on element kinds', () => {
  it('passes the kind metadata to its elements', async ({ expect }) => {
    const { validate, buildLikeC4Model } = createTestServices()
    const { errors } = await validate(`
      ${spec}
      model {
        queue orders
        queue payments
      }
    `)
    expect(errors).toEqual([])

    const model = await buildLikeC4Model()
    for (const id of ['orders', 'payments'] as const) {
      expect(model.element(id).getMetadata()).toEqual({
        module: 'terraform-aws-sqs',
        tier: 'standard',
      })
    }
    expect(model.specification.metadataKeys).toEqual(['module', 'tier'])
  })

  it('lets the element override a key and keeps the other ones', async ({ expect }) => {
    const { validate, buildLikeC4Model } = createTestServices()
    await validate(`
      ${spec}
      model {
        queue orders {
          metadata {
            tier 'critical'
            owner 'team-a'
          }
        }
      }
    `)

    const orders = (await buildLikeC4Model()).element('orders')
    expect(orders.getMetadata()).toEqual({
      module: 'terraform-aws-sqs',
      tier: 'critical',
      owner: 'team-a',
    })
  })

  it('adds nothing to elements of a kind without metadata', async ({ expect }) => {
    const { validate, buildLikeC4Model } = createTestServices()
    await validate(`
      ${spec}
      model {
        service api
      }
    `)

    const api = (await buildLikeC4Model()).element('api')
    expect(api.$element.metadata).toBeUndefined()
  })

  it('merges extend on top of the kind metadata', async ({ expect }) => {
    const { validate, buildLikeC4Model } = createTestServices()
    await validate(`
      ${spec}
      model {
        queue orders
      }
    `)
    await validate(`
      model {
        extend orders {
          metadata {
            tier 'critical'
            owner 'team-a'
          }
        }
      }
    `)

    const orders = (await buildLikeC4Model()).element('orders')
    expect(orders.getMetadata()).toEqual({
      module: 'terraform-aws-sqs',
      tier: ['standard', 'critical'],
      owner: 'team-a',
    })
  })

  it('keeps the metadata in the element kind specification', async ({ expect }) => {
    const { validate, buildLikeC4Model } = createTestServices()
    await validate(spec)

    const model = await buildLikeC4Model()
    expect(model.specification.elements['queue']).toMatchObject({
      metadata: {
        module: 'terraform-aws-sqs',
        tier: 'standard',
      },
    })
    expect(model.specification.elements['service']).not.toHaveProperty('metadata')
  })

  it('does not accept metadata on deployment node kinds', async ({ expect }) => {
    const { validate } = createTestServices()
    const { errors } = await validate(`
      specification {
        deploymentNode node {
          metadata {
            module 'terraform-aws-sqs'
          }
        }
      }
    `)
    expect(errors[0]).toContain('found `metadata`')
  })
})
