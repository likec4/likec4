import { type TestContext, describe } from 'vitest'
import { type TestServices, test as it } from '../test'

const model = `
  specification {
    element component
    deploymentNode environment
    deploymentNode node
    deploymentNode zone
    tag epic-123
    tag next
    relationship https
  }
  model {
    component user
    component system {
      component backend {
        component model
        component api
      }
      component auth {
        component api
      }
      component frontend
    }
    component infra {
      component database
    }

    backend.model -> infra.database
    backend.api -> backend.model
    auth.api -> backend.api
    frontend -> auth.api
    frontend -> backend.api
    user -> frontend
  }
  deployment {
    node user {
      instanceOf user
    }
    environment dev {
      node backend {
        instanceOf backend.model
        instanceOf backend.api
      }
      node devnode {
        instanceOf auth.api
        instanceOf frontend
      }
      node database {
        instanceOf infra.database
      }
    }
    environment prod {
      zone z1 {
        node frontend {
          instanceOf frontend
        }
        node backend {
          instanceOf backend.model
          instanceOf backend.api
        }
      }
      zone z2 {
        node frontend {
          instanceOf frontend
        }
        node backend {
          instanceOf backend.model
          instanceOf backend.api
        }
      }
      node shared {
        instanceOf auth.api
        instanceOf infra.database
      }
    }
  }
`
async function mkTestServices({ expect, t }: Pick<TestContext, 'expect'> & { t: TestServices }) {
  expect.hasAssertions()
  const { validate } = t
  await validate(model, 'model.c4')

  const validateView = (view: string) =>
    validate(`
      views {
        ${view}
      }
    `)

  const validateRules = (rules: string) =>
    validateView(`
      deployment view tmp {
        ${rules}
      }
    `)

  return {
    view: {
      valid: async (view: string) => {
        const { errors, warnings } = await validateView(view)
        expect(errors.concat(warnings).join('\n')).toEqual('')
      },
      invalid: async (view: string) => {
        const { errors } = await validateView(view)
        expect(errors).not.toEqual([])
      },
    },
    valid: async (rules: string) => {
      const { errors, warnings } = await validateRules(rules)
      expect(errors.join('\n'), 'errors').to.be.empty
      expect(warnings.join('\n'), 'warnings').to.be.empty
    },
    onlyWarnings: async (rules: string) => {
      const { errors, warnings } = await validateRules(rules)
      expect(errors.join('\n'), 'errors').to.be.empty
      expect(warnings.join('\n'), 'warnings').not.to.be.empty
    },
    invalid: async (rules: string) => {
      const { errors, warnings } = await validateRules(rules)
      expect(errors.join('\n'), 'errors').not.to.be.empty
      expect(warnings.join('\n'), 'warnings').to.be.empty
    },
  }
}

describe('Deployment views:', () => {
  it('supports styled, unnamed and nested groups with deployment predicates', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      group 'Production' {
        color amber
        border solid
        opacity 20%
        include prod
        group {
          include prod.z1.*
          exclude prod.z1.frontend
          include prod.z1.backend -> prod.z2.backend
        }
      }
    `)
  })

  it('rejects logical element includes inside deployment groups', async ({ expect, t }) => {
    const { invalid } = await mkTestServices({ expect, t })
    await invalid(`
      group 'Logical' {
        group {
          include system.backend
        }
      }
    `)
  })

  it('rejects styles and global predicate references inside deployment groups', async ({ expect, t }) => {
    const { invalid } = await mkTestServices({ expect, t })
    await invalid(`group { style prod { color amber } }`)
    await invalid(`group { global predicate shared }`)
  })

  it('valid views', async ({ expect, t }) => {
    const { view } = await mkTestServices({ expect, t })
    await view.valid(`
      deployment view index {
      }
    `)

    await view.valid(`
      deployment view index1 {
        title 'Index'
      }
    `)

    await view.valid(`
      deployment view index2 {
        #epic-123 #next
        title 'with title'
        description 'with description'
      }
    `)
  })

  it('invalid views', async ({ expect, t }) => {
    const { view } = await mkTestServices({ expect, t })
    await view.valid(`
      deployment view index {
      }
    `)
    // Fail for same name
    await view.invalid(`
      deployment view index {
      }
    `)
    await view.invalid(`
      deployment view system.backend {
      }
    `)
    await view.invalid(`
      deployment view of system {
      }
    `)
  })

  it('valid relation rules', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })

    await valid(`
      include * -> *
      include * -> * where tag is #next
      include * -> * where kind is https or tag is #next
      include * -> * where source.kind is zone
      include * -> * where source.kind is component
      include * -> * where metadata.protocol is "grpc"
      include * -> * where source.metadata.env is "prod"
      include * -> * where target.metadata.env is "staging"
      include * -> * where metadata.version
    `)
  })

  it('valid element rules', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })

    await valid(`
      include *
      include *, user

      include * where tag is #next
      include * where kind is zone
      include * where kind is component
      include user, * where tag is #next
      include * where metadata.env is "production"
      include * where metadata.env is not "staging"
      include * where metadata.version
    `)
  })
})
