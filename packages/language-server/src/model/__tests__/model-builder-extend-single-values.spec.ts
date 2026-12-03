import { describe, it } from 'vitest'
import { createTestServices } from '../../test'

const spec = `
  specification {
    element component {
      technology 'Default tech'
      description 'Default description'
    }
    element plain
    relationship async {
      technology 'Kafka'
    }
  }
`

describe('LikeC4ModelBuilder - extend with description, summary and technology', () => {
  it('sets the fields the element does not have', async ({ expect }) => {
    const { addDocument, buildLikeC4Model } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        plain api
      }
    `)
    await addDocument(`
      model {
        extend api {
          summary 'Public API'
          description 'Written by hand, next to the generated model'
          technology 'Go'
        }
      }
    `)

    const api = (await buildLikeC4Model()).element('api').$element
    expect(api.summary).toEqual({ txt: 'Public API' })
    expect(api.description).toEqual({ txt: 'Written by hand, next to the generated model' })
    expect(api.technology).toBe('Go')
  })

  it('replaces the defaults of the element kind', async ({ expect }) => {
    const { addDocument, buildLikeC4Model } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        component api
      }
    `)
    await addDocument(`
      model {
        extend api {
          technology 'Go'
        }
      }
    `)

    const api = (await buildLikeC4Model()).element('api').$element
    expect(api.technology).toBe('Go')
    expect(api.description).toEqual({ txt: 'Default description' })
  })

  it('keeps what the element defines itself', async ({ expect }) => {
    const { addDocument, buildLikeC4Model } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        plain api 'API' 'Own summary' 'Rust' {
          description 'Own description'
        }
      }
    `)
    await addDocument(`
      model {
        extend api {
          summary 'From extend'
          description 'From extend'
          technology 'From extend'
        }
      }
    `)

    const api = (await buildLikeC4Model()).element('api').$element
    expect(api.summary).toEqual({ txt: 'Own summary' })
    expect(api.description).toEqual({ txt: 'Own description' })
    expect(api.technology).toBe('Rust')
  })

  it('takes the first extend when several set the same field', async ({ expect }) => {
    const { addDocument, buildLikeC4Model } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        plain api
        extend api {
          technology 'First'
        }
        extend api {
          technology 'Second'
        }
      }
    `)

    const api = (await buildLikeC4Model()).element('api').$element
    expect(api.technology).toBe('First')
  })

  it('skips an empty technology when taking the first extend', async ({ expect }) => {
    const { addDocument, buildLikeC4Model } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        plain api
        extend api {
          technology ''
          summary 'Public API'
        }
        extend api {
          technology 'Rust'
        }
      }
    `)

    const api = (await buildLikeC4Model()).element('api').$element
    expect(api.technology).toBe('Rust')
  })

  it('sets description and technology of a relationship', async ({ expect }) => {
    const { addDocument, buildLikeC4Model } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        plain api
        plain db
        plain queue
        api -> db 'reads'
        api -[async]-> queue 'publishes'
      }
    `)
    await addDocument(`
      model {
        extend api -> db 'reads' {
          description 'Read replica only'
          technology 'SQL'
        }
        extend api -[async]-> queue 'publishes' {
          technology 'RabbitMQ'
        }
      }
    `)

    const relations = [...(await buildLikeC4Model()).relationships()]
    const reads = relations.find(r => r.title === 'reads')!.$relationship
    expect(reads.description).toEqual({ txt: 'Read replica only' })
    expect(reads.technology).toBe('SQL')
    const publishes = relations.find(r => r.title === 'publishes')!.$relationship
    expect(publishes.technology).toBe('RabbitMQ')
  })

  it('matches a relationship whose title comes from its kind', async ({ expect }) => {
    const { addDocument, buildLikeC4Model } = createTestServices()
    await addDocument(`
      specification {
        element plain
        tag hot
        relationship publishes {
          title 'publishes'
        }
      }
      model {
        plain api
        plain queue
        api -[publishes]-> queue
        extend api -[publishes]-> queue {
          #hot
          technology 'RabbitMQ'
        }
      }
    `)

    const [rel] = [...(await buildLikeC4Model()).relationships()]
    expect(rel!.title).toBe('publishes')
    expect(rel!.tags).toEqual(['hot'])
    expect(rel!.$relationship.technology).toBe('RabbitMQ')
  })

  it('keeps what the relationship defines itself', async ({ expect }) => {
    const { addDocument, buildLikeC4Model } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        plain api
        plain db
        api -> db 'reads' {
          technology 'Postgres'
        }
        extend api -> db 'reads' {
          technology 'SQL'
        }
      }
    `)

    const [reads] = [...(await buildLikeC4Model()).relationships()]
    expect(reads!.$relationship.technology).toBe('Postgres')
  })
})
