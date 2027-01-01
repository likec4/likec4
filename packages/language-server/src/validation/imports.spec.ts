import { describe, it } from 'vitest'
import { createMultiProjectTestServices, createTestServices } from '../test'

describe('import checks', () => {
  it('should report invalid import from same project (default)', async ({ expect }) => {
    using t = createTestServices()
    const { diagnostics } = await t.validate(`
      import c1 from 'default'
      specification {
        element component
      }
      model {
        component c1
      }
    `)
    expect.soft(diagnostics).toHaveLength(1)
    expect(diagnostics).toMatchObject([
      { severity: 1, message: 'Imported project cannot be the same as the current project' },
    ])
  })

  it('should report invalid import from same project (non-default)', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      project1: {
        'doc1': `
          specification {
            element component
          }
          model {
            component c1
          }
        `,
        'doc2': `
          import c1 from 'project1'
        `,
      },
    })

    const { diagnostics } = await t.validateAll()
    expect.soft(diagnostics).toHaveLength(1)
    expect(diagnostics).toMatchObject([
      { severity: 1, message: 'Imported project cannot be the same as the current project' },
    ])
  })

  it('should report invalid import', async ({ expect }) => {
    using t = createTestServices()
    const { diagnostics } = await t.validate(`
      import c1 from 'project1'
    `)
    expect.soft(diagnostics).toHaveLength(2)
    expect(diagnostics).toMatchObject([
      { severity: 1, message: 'Imported project not found' },
      { severity: 1, message: `Could not resolve reference to Element named 'c1'.` },
    ])
  })

  it('should survive an import that is not finished', async ({ expect }) => {
    using t = createTestServices()
    // the project name is not typed yet
    for (const text of [`import c1 from`, `import { c1 } from `, `import { c1 }`, `import`]) {
      const { diagnostics } = await t.validate(`
        ${text}
        specification {
          element component
        }
        model {
          component c2
        }
      `)
      expect.soft(diagnostics.length, text).toBeGreaterThan(0)
      const model = await t.buildModel()
      expect.soft(Object.keys(model.elements), text).toEqual(['c2'])
    }
  })

  it('should not report valid imports', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      project1: {
        'doc1': `
          specification {
            element component
          }
          model {
            component c1
            component c2
          }
        `,
      },
      project2: {
        'doc2': `
          import c1 from 'project1'
          import c2 from 'project1'
        `,
      },
      project3: {
        'doc2': `
          import { c1, c2 } from 'project1'
        `,
      },
    })

    const { diagnostics } = await t.validateAll()
    expect.soft(diagnostics).toHaveLength(0)
  })
  it('should report invalid imports from another project', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      project1: {
        'doc1': `
          specification {
            element component
          }
          model {
            component c1
          }
        `,
      },
      project2: {
        'doc1': `
          import c2 from 'project1'
        `,
      },
    })

    const { diagnostics } = await t.validateAll()
    expect.soft(diagnostics).toHaveLength(1)
    expect(diagnostics).toMatchObject([
      { severity: 1, message: `Could not resolve reference to Element named 'c2'.` },
    ])
  })
})
