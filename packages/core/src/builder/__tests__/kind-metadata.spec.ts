import { describe, expect, it } from 'vitest'
import { Builder } from '../Builder'

describe('Builder element kind metadata', () => {
  const builder = Builder.specification({
    elements: {
      queue: {
        metadata: {
          module: 'terraform-aws-sqs',
          tier: 'standard',
        },
      },
    },
    metadataKeys: ['module', 'tier', 'owner'],
  })

  it('merges the element metadata over the kind metadata key by key', () => {
    const model = builder
      .model(({ queue }, _) =>
        _(
          queue('orders', { metadata: { tier: 'critical', owner: 'payments' } }),
        )
      )
      .build()

    expect(model.elements['orders']?.metadata).toEqual({
      module: 'terraform-aws-sqs',
      tier: 'critical',
      owner: 'payments',
    })
  })

  it('gives the kind metadata to elements without their own', () => {
    const model = builder
      .model(({ queue }, _) => _(queue('events')))
      .build()

    expect(model.elements['events']?.metadata).toEqual({
      module: 'terraform-aws-sqs',
      tier: 'standard',
    })
  })
})
