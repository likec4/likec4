import type {
  Fqn,
  ProjectId,
} from '@likec4/core'
import type { LikeC4Services } from '../../module'
import { type ExpectStatic, describe } from 'vitest'
import { createMultiProjectTestServices, test as it } from '../../test'

function asserts(services: LikeC4Services, expect: ExpectStatic) {
  return {
    expectDirectChildrenOf(fqn: string) {
      const projectId = services.shared.workspace.ProjectsManager.defaultProjectId!
      const children = services.likec4.FqnIndex.directChildrenOf(projectId, fqn as Fqn).toArray().map((
        { name, id },
      ) => ({
        name,
        fqn: id,
      }))
      return expect(children)
    },
    expectDescendantsOf(fqn: string) {
      const projectId = services.shared.workspace.ProjectsManager.defaultProjectId!
      const children = services.likec4.FqnIndex.uniqueDescedants(projectId, fqn as Fqn).toArray().map((
        { name, id },
      ) => ({
        name,
        fqn: id,
      }))
      return expect(children)
    },
  }
}

describe('Fqn Index', () => {
  it('one document - one level', async ({ expect, t }) => {
    const { addDocument, validateAll, services } = t
    const { expectDirectChildrenOf, expectDescendantsOf } = asserts(services, expect)
    await addDocument(`
        specification {
          element component
        }
        model {
          component c1 {
            component c2
            component c2
            component c3
          }
        }
      `)

    await validateAll()

    expectDirectChildrenOf('c1').toEqual([
      { name: 'c3', fqn: 'c1.c3' },
    ])
    expectDescendantsOf('c1').toEqual([
      { name: 'c3', fqn: 'c1.c3' },
    ])
  })

  it('one document - more levels', async ({ expect, t }) => {
    const { validate, services } = t
    const { expectDirectChildrenOf, expectDescendantsOf } = asserts(services, expect)
    await validate(`
        specification {
          element component
        }
        model {
          component c1 {
            component c2_1 {
              component c3_1
              component c3_2
            }
            component c2_2 {
              component c3_2
              component c3_3
            }
          }
        }
      `)
    expectDirectChildrenOf('c1').toEqual([
      { name: 'c2_1', fqn: 'c1.c2_1' },
      { name: 'c2_2', fqn: 'c1.c2_2' },
    ])
    expectDescendantsOf('c1').toEqual([
      { name: 'c2_1', fqn: 'c1.c2_1' },
      { name: 'c2_2', fqn: 'c1.c2_2' },
      { name: 'c3_1', fqn: 'c1.c2_1.c3_1' },
      // duplicate
      // { name: 'c3_2', fqn: 'c1.c2_1.c3_2' },
      { name: 'c3_3', fqn: 'c1.c2_2.c3_3' },
    ])

    expectDirectChildrenOf('c1.c2_1').toEqual([
      { name: 'c3_1', fqn: 'c1.c2_1.c3_1' },
      { name: 'c3_2', fqn: 'c1.c2_1.c3_2' },
    ])
    expectDescendantsOf('c1.c2_1').toEqual([
      { name: 'c3_1', fqn: 'c1.c2_1.c3_1' },
      { name: 'c3_2', fqn: 'c1.c2_1.c3_2' },
    ])

    expectDirectChildrenOf('c1.c2_2').toEqual([
      { name: 'c3_2', fqn: 'c1.c2_2.c3_2' },
      { name: 'c3_3', fqn: 'c1.c2_2.c3_3' },
    ])
    expectDescendantsOf('c1.c2_2').toEqual([
      { name: 'c3_2', fqn: 'c1.c2_2.c3_2' },
      { name: 'c3_3', fqn: 'c1.c2_2.c3_3' },
    ])
  })

  it('extend element', async ({ expect, t }) => {
    const { validate, services } = t
    const { expectDirectChildrenOf, expectDescendantsOf } = asserts(services, expect)
    await validate(`
        specification {
          element component
        }
        model {
          component c1 {
            component c2
            component duplicate {
              component d1
            }
          }
        }
      `)
    expectDirectChildrenOf('c1').toEqual([
      { name: 'c2', fqn: 'c1.c2' },
      { name: 'duplicate', fqn: 'c1.duplicate' },
    ])
    expectDescendantsOf('c1').toEqual([
      { name: 'c2', fqn: 'c1.c2' },
      { name: 'duplicate', fqn: 'c1.duplicate' },
      { name: 'd1', fqn: 'c1.duplicate.d1' },
    ])

    await validate(`
        model {
          extend c1 {
            component c3
            component duplicate {
              component d2
            }
            // bubble up
            component d1
          }
        }
      `)
    expectDirectChildrenOf('c1').toEqual([
      { name: 'c2', fqn: 'c1.c2' },
      { name: 'c3', fqn: 'c1.c3' },
      { name: 'd1', fqn: 'c1.d1' },
    ])
    expectDescendantsOf('c1').toEqual([
      { name: 'c2', fqn: 'c1.c2' },
      { name: 'c3', fqn: 'c1.c3' },
      { name: 'd1', fqn: 'c1.d1' },
      { name: 'd2', fqn: 'c1.duplicate.d2' },
    ])
  })

  it('extend element (multiple)', async ({ expect, t }) => {
    const { parse, validateAll, services } = t
    const { expectDirectChildrenOf, expectDescendantsOf } = asserts(services, expect)
    await parse(`
        specification {
          element component
        }
        model {
          component c1 {
            component c2
          }
        }
      `)
    await parse(`
         model {
          extend c1.c2.c3 {
            component c4
          }
          extend c1.c2 {
            component c5
          }
        }
      `)
    await parse(`
         model {
          extend c1.c2 {
            component c3
          }
        }
      `)
    await validateAll()
    expectDirectChildrenOf('c1').toEqual([
      { name: 'c2', fqn: 'c1.c2' },
    ])
    expectDirectChildrenOf('c1.c2').toEqual([
      { name: 'c3', fqn: 'c1.c2.c3' },
      { name: 'c5', fqn: 'c1.c2.c5' },
    ])
    expectDescendantsOf('c1').toEqual([
      { name: 'c2', fqn: 'c1.c2' },
      { name: 'c3', fqn: 'c1.c2.c3' },
      { name: 'c5', fqn: 'c1.c2.c5' },
      { name: 'c4', fqn: 'c1.c2.c3.c4' },
    ])
    expectDescendantsOf('c1.c2').toEqual([
      { name: 'c3', fqn: 'c1.c2.c3' },
      { name: 'c5', fqn: 'c1.c2.c5' },
      { name: 'c4', fqn: 'c1.c2.c3.c4' },
    ])
  })

  it('elements: all elements of the project, including nested and extended', async ({ expect, t }) => {
    const { parse, validateAll, services } = t
    const projectId = services.shared.workspace.ProjectsManager.defaultProjectId!
    const elementIds = () => services.likec4.FqnIndex.elements(projectId).map(({ id }) => id).toArray().sort()

    await parse(`
        specification {
          element component
        }
        model {
          component c1 {
            component c2 {
              component c3
            }
          }
          component e1
        }
      `)
    await parse(`
        model {
          extend c1.c2 {
            component c4
          }
        }
      `)
    await validateAll()
    expect(elementIds()).toEqual([
      'c1',
      'c1.c2',
      'c1.c2.c3',
      'c1.c2.c4',
      'e1',
    ])

    // Cache is invalidated when a document is added
    await parse(`
        model {
          component e2
        }
      `)
    await validateAll()
    expect(elementIds()).toEqual([
      'c1',
      'c1.c2',
      'c1.c2.c3',
      'c1.c2.c4',
      'e1',
      'e2',
    ])
  })

  it('byFqn: returns declarations from all documents in document order', async ({ expect, t }) => {
    const { parse, validateAll, removeDocument, services } = t
    const projectId = services.shared.workspace.ProjectsManager.defaultProjectId!
    const byFqn = (fqn: string) =>
      services.likec4.FqnIndex.byFqn(projectId, fqn as Fqn)
        .map(({ id, documentUri }) => `${id}@${documentUri.path.split('/').pop()}`)
        .toArray()

    await parse(
      `
        specification {
          element component
        }
        model {
          component c1 {
            component c2
          }
        }
      `,
      'a.c4',
    )
    const docB = await parse(
      `
        model {
          component c1
          extend c1 {
            component c2
          }
        }
      `,
      'b.c4',
    )
    await validateAll()
    expect(byFqn('c1')).toEqual(['c1@a.c4', 'c1@b.c4'])
    expect(byFqn('c1.c2')).toEqual(['c1.c2@a.c4', 'c1.c2@b.c4'])
    expect(byFqn('c1.c3')).toEqual([])

    // Cache is invalidated when a document is added
    await parse(
      `
        model {
          extend c1 {
            component c3
          }
        }
      `,
      'c.c4',
    )
    await validateAll()
    expect(byFqn('c1.c3')).toEqual(['c1.c3@c.c4'])

    // Cache is invalidated when a document is removed
    await removeDocument(docB)
    await validateAll()
    expect(byFqn('c1')).toEqual(['c1@a.c4'])
    expect(byFqn('c1.c2')).toEqual(['c1.c2@a.c4'])
  })

  it('byFqn: scoped to project', async ({ expect }) => {
    const { services, validateAll } = await createMultiProjectTestServices({
      p1: {
        doc: `
          specification {
            element component
          }
          model {
            component c1
          }
        `,
      },
      p2: {
        doc: `
          specification {
            element component
          }
          model {
            component c1
            component c2
          }
        `,
      },
    })
    await validateAll()
    const byFqn = (projectId: string, fqn: string) =>
      services.likec4.FqnIndex.byFqn(projectId as ProjectId, fqn as Fqn)
        .map(({ documentUri }) => documentUri.path.split('/').slice(-2).join('/'))
        .toArray()

    expect(byFqn('p1', 'c1')).toEqual(['p1/doc.c4'])
    expect(byFqn('p2', 'c1')).toEqual(['p2/doc.c4'])
    expect(byFqn('p1', 'c2')).toEqual([])
    expect(byFqn('p2', 'c2')).toEqual(['p2/doc.c4'])
  })
})
