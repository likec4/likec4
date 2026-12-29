import { type TestContext, describe } from 'vitest'
import { type TestServices, test as it } from '../test'

const model = `
  specification {
    element component
    tag epic-123
    tag next
    color custom-color #ff0000
  }
  model {
    component user
    component system {
      component backend {
        component model
        component api {
          #next
        }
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
      view {
        ${rules}
      }
    `)

  return {
    valid: async (view: string) => {
      const { errors, warnings } = await validateView(view)
      expect(errors.concat(warnings).join('\n')).toEqual('')
    },
    invalid: async (view: string) => {
      const { errors } = await validateView(view)
      expect(errors).not.toEqual([])
    },
  }
}

describe('dynamic views', () => {
  it('valid dynamic view', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      dynamic view index1 {
        title 'System Context'

        user -> system.frontend 'User uses System'
        system.frontend -> system.backend 'frontend uses backend'
        system.frontend <- system.backend

        style * {
          color custom-color
        }
        autoLayout BottomTop
      }
    `)
  })

  it('valid dynamic view with custom step', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      dynamic view index1 {
        title 'System Context'

        user -> system.frontend 'User uses System' {
          description 'some description'
          color red
        }
        system.frontend -> system.backend 'frontend uses backend'
        system.frontend <- system.backend

        style * {
          color red
          multiple true
        }
        autoLayout BottomTop
      }
    `)
  })

  it('valid dynamic view with step and notation', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      dynamic view index1 {
        title 'System Context'

        user -> system.frontend 'User uses System' {
          description 'some description'
          color red
          notation 'some notation'
        }
        system.frontend -> system.backend 'frontend uses backend'
        system.frontend <- system.backend

        style * {
          color red
        }
        autoLayout BottomTop
      }
    `)
  })

  it('valid dynamic view with tags and links', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      dynamic view index1 {
        #epic-123 #next
        title 'System Context'
        description: "
          Index view description
        ";
        link https://domain.com/path

        user -> system.frontend 'User uses System'
        system.frontend -> system.backend 'frontend uses backend'
        system.frontend <- system.backend

        style * {
          color red
        }
        autoLayout BottomTop
      }
    `)
  })

  it('valid dynamic view with notes', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      dynamic view index1 {
        user -> system.frontend 'User uses System'
        system.frontend -> system.backend 'frontend uses backend'
        system.frontend <- system.backend {
          title 'backend uses frontend'
          notes 'some note'
        }

        style * {
          color red
        }
        autoLayout BottomTop
      }
    `)
  })

  it('valid dynamic view with markdown notes', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      dynamic view index1 {
        user -> system.frontend 'User uses System'
        system.frontend -> system.backend 'frontend uses backend'
        system.frontend <- system.backend {
          title 'backend uses frontend'
          notes: """
            # Title
            - bullet
          """
        }

        style * {
          color red
        }
        autoLayout BottomTop
      }
    `)
  })

  it('valid dynamic view with correct navigateTo', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      dynamic view view1 {
        user -> system.frontend 'User uses System' {
          navigateTo view2
        }
      }
      dynamic view view2 {
        system.frontend -> system.backend 'frontend uses backend' {
          navigateTo view1
        }
      }
    `)
  })

  it('valid dynamic view with parallel steps', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      dynamic view parallelSteps {
        parallel {
          user -> system.frontend 'User uses System'
          system.frontend -> system.backend 'frontend uses backend'
        }
        parallel {
          system.frontend <- system.backend
        }
      }
    `)
  })

  it('valid dynamic view with empty parallel steps', async ({ expect, t }) => {
    const { valid } = await mkTestServices({ expect, t })
    await valid(`
      dynamic view parallelSteps {
        parallel {
        }
        parallel {
          system.frontend <- system.backend 'frontend uses backend' {
            description 'some description'
          }
        }
      }
    `)
  })

  it('invalid dynamic view with nested parallel steps', async ({ expect, t }) => {
    const { invalid } = await mkTestServices({ expect, t })
    await invalid(`
      dynamic view parallelSteps {
        parallel {
          user -> system.frontend 'User uses System'
          system.frontend -> system.backend 'frontend uses backend'

          parallel {
            system.frontend <- system.backend
          }
        }
      }
    `)
  })

  it('invalid views', async ({ expect, t }) => {
    const { invalid } = await mkTestServices({ expect, t })
    await invalid(`
      dynamic view index2 {
        - asd - asd
      }
    `)
  })

  //  it.skip('valid views example', async ({ expect, t }) => {
  //   const { valid } = await mkTestServices({ expect, t })
  //   await valid(`
  //     dynamic view index1 {
  //       user
  //         -> system.frontend 'User uses System'
  //          -> system.backend 'System uses Backend'
  //          <- 'System uses Backend'
  //         <-

  //       user -> system.frontend 'User uses System' {
  //         -> system.backend 'System uses Backend' {
  //           <- 'System uses Backend'
  //         }
  //         <-
  //       }

  //          1.1. -> system.backend {

  //          }
  //          1.2. <- system.backend

  //       2. system.frontend -> system.backend
  //           'System uses Backend'

  //       system.backend -> system.frontend
  //     }
  //   `)
  // })
})
