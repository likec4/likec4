import { type ExpectStatic, describe } from 'vitest'
import { type TestServices, test as it } from '../../test'

const model = `
    specification {
      element element
      deploymentNode node
    }
    model {
      element e1 {
        element e2
        element e3
      }
    }
    deployment {
      node n1 {
        i1 = instanceOf e1
      }
      node n2 {
      }
    }
  `

function mkTestServices(expect: ExpectStatic, t: TestServices) {
  expect.hasAssertions()
  const { validate } = t

  const validateView = (view: string) =>
    validate(`
      ${model}
      views {
        ${view}
      }
    `)

  const validateRules = (rules: string) =>
    validateView(`
      deployment view test {
        ${rules}
      }
    `)

  return {
    validateRules,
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
      expect.soft(errors.join('\n'), 'errors').to.be.empty
      expect.soft(warnings.join('\n'), 'warnings').not.to.be.empty
      return {
        errors,
        warnings,
      }
    },
    invalid: async (rules: string) => {
      const { errors, warnings } = await validateRules(rules)
      expect.soft(errors.join('\n'), 'errors').not.to.be.empty
      expect.soft(warnings.join('\n'), 'warnings').to.be.empty
      return {
        errors,
        warnings,
      }
    },
  }
}

describe('checkFqnRefExpr', () => {
  it('should not warn', async ({ expect, t }) => {
    const { validate } = t
    const { errors } = await validate(`${model}
      views {
        deployment view dep1 {
          include n1.i1
        }
      }
    `)
    expect(errors).toEqual([])
  })

  it('should error if include model element', async ({ expect, t }) => {
    const { invalid } = mkTestServices(expect, t)
    const { errors } = await invalid(`
        include e2
      `)
    expect(errors).toEqual(['Deployment view predicate must reference deployment model'])
  })

  it('should error if include model element with selector', async ({ expect, t }) => {
    const { invalid } = mkTestServices(expect, t)
    const { errors } = await invalid(`
        include e2.**
      `)
    expect(errors).toEqual(['Deployment view predicate must reference deployment model'])
  })

  it('should error if include instances internals', async ({ expect, t }) => {
    const { invalid } = mkTestServices(expect, t)
    const { errors } = await invalid(`
        include i1.e2
      `)
    expect(errors).toEqual(['Must reference deployment nodes or instances, but not internals'])
  })

  it('should warn if instance with selector', async ({ expect, t }) => {
    const { onlyWarnings } = mkTestServices(expect, t)
    const { warnings } = await onlyWarnings(`
        include i1._
      `)
    expect(warnings).toEqual([
      `Selector '._' applies to deployment nodes only, ignored here`,
    ])
  })

  it('should not warn if node with selector', async ({ expect, t }) => {
    const { valid } = mkTestServices(expect, t)
    await valid(`
        include n1._
      `)
  })

  it('should not warn inside style', async ({ expect, t }) => {
    const { valid } = mkTestServices(expect, t)
    await valid(`
      style e1 {
        color red
      }
    `)
  })

  it('should not warn inside style (instanceOf)', async ({ expect, t }) => {
    const { valid } = mkTestServices(expect, t)
    await valid(`
      style i1.e2 {
        color red
      }
    `)
  })
})
