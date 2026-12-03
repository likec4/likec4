import { describe, it } from 'vitest'
import { createTestServices } from '../test'

const spec = `
  specification {
    element component {
      technology 'Default tech'
    }
  }
`

describe('extend with description, summary and technology', () => {
  it('accepts fields the element does not have', async ({ expect }) => {
    const { addDocument, validateAll } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        component api
      }
    `)
    await addDocument(`
      model {
        extend api {
          summary 'Public API'
          description 'Written by hand'
          technology 'Go'
        }
      }
    `)

    const { errors } = await validateAll()
    expect(errors).toEqual([])
  })

  it('reports fields the element already has', async ({ expect }) => {
    const { addDocument, validateAll } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        component api 'API' 'Own summary' 'Rust' {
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

    const { errors } = await validateAll()
    expect(errors).toEqual([
      'The element already has a summary, extend can set it only when it is missing',
      'The element already has a description, extend can set it only when it is missing',
      'The element already has a technology, extend can set it only when it is missing',
    ])
  })

  it('reports a field set by several extends', async ({ expect }) => {
    const { addDocument, validateAll } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        component api
        extend api {
          description 'One'
        }
      }
    `)
    await addDocument(`
      model {
        extend api {
          description 'Two'
          technology 'Go'
        }
      }
    `)

    const { errors } = await validateAll()
    expect(errors).toEqual([
      'Another extend of this element also sets the description',
      'Another extend of this element also sets the description',
    ])
  })

  it('reports fields the relationship already has', async ({ expect }) => {
    const { addDocument, validateAll } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        component api
        component db
        api -> db 'reads' 'Own description' 'Postgres'
      }
    `)
    await addDocument(`
      model {
        extend api -> db 'reads' {
          description 'From extend'
          technology 'From extend'
        }
        extend api -> db 'reads' {
          technology 'Another'
        }
      }
    `)

    const { errors } = await validateAll()
    expect(errors).toEqual([
      'The relationship already has a description, extend can set it only when it is missing',
      'The relationship already has a technology, extend can set it only when it is missing',
      'The relationship already has a technology, extend can set it only when it is missing',
    ])
  })

  it('reports a relationship field set by several extends', async ({ expect }) => {
    const { addDocument, validateAll } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        component api
        component db
        api -> db 'reads'
        extend api -> db 'reads' {
          technology 'SQL'
        }
        extend api -> db 'reads' {
          technology 'Postgres'
        }
      }
    `)

    const { errors } = await validateAll()
    expect(errors).toEqual([
      'Another extend of this relationship also sets the technology',
      'Another extend of this relationship also sets the technology',
    ])
  })

  it('reports the fields inside a diff', async ({ expect }) => {
    const { addDocument, validateAll } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        component api
      }
      diff rfc1 {
        add {
          extend api {
            description 'Changed by the diff'
          }
        }
      }
    `)

    const { errors } = await validateAll()
    expect(errors).toEqual(['Inside a diff, extend can only add tags, links and metadata'])
  })

  it('reports the title', async ({ expect }) => {
    const { addDocument, validateAll } = createTestServices()
    await addDocument(`
      ${spec}
      model {
        component api
        component db
        api -> db 'reads'
      }
    `)
    await addDocument(`
      model {
        extend api {
          title 'From extend'
        }
        extend api -> db 'reads' {
          title 'From extend'
        }
      }
    `)

    const { errors } = await validateAll()
    expect(errors).toEqual([
      'Extend cannot set the title',
      'Extend cannot set the title, it identifies the relationship',
    ])
  })

  it('reports the fields in a deployment extend', async ({ expect }) => {
    const { addDocument, validateAll } = createTestServices()
    await addDocument(`
      specification {
        deploymentNode node
        tag next
      }
      deployment {
        node prod
      }
    `)
    await addDocument(`
      deployment {
        extend prod {
          #next
          description 'From extend'
          technology 'From extend'
        }
      }
    `)

    const { errors } = await validateAll()
    expect(errors).toEqual([
      'Deployment extend can only add tags, links and metadata',
      'Deployment extend can only add tags, links and metadata',
    ])
  })
})
