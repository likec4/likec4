import type { ProjectId, ViewId } from '@likec4/core'
import { deepEqual } from 'fast-equals'
import { indexBy } from 'remeda'
import { describe, vi } from 'vitest'
import { createMultiProjectTestServices, testFileScope as it } from '../test'

describe('LikeC4Views', () => {
  it('diagrams returns cached result', async ({ expect, t }) => {
    await t.validate(`
      specification {
        element component
      }
      model {
        component sys1
        component sys2
        sys1 -> sys2
      }
      views {
        view index {
          include *
        }
      }
    `)
    const diagrams1 = await t.services.likec4.Views.diagrams()
    const diagrams2 = await t.services.likec4.Views.diagrams()
    expect(diagrams2 !== diagrams1).toBe(true)
    expect(deepEqual(diagrams1, diagrams2)).toBe(true)
  })

  it('diagrams returns cached result if there are no changes', async ({ expect, t }) => {
    await t.parse(`
      specification {
        element component
      }
      model {
        component sys1
        component sys2 {
          component sys22 {
            -> sys1
          }
        }
      }
      views {
        view index {
          include *
        }
        view sys2 of sys2 {
          include *
        }
      }
    `)

    const first = await t.validateAll()
    expect(first.errors).toHaveLength(0)

    const diagrams1 = await t.services.likec4.Views.diagrams().then(d => indexBy(d, v => v.id as 'index' | 'sys2'))
    // add model
    await t.parse(`
      model {
        component sys3
      }
    `)

    const second = await t.validateAll()
    expect(second.errors).toHaveLength(0)

    const diagrams2 = await t.services.likec4.Views.diagrams().then(d => indexBy(d, v => v.id as 'index' | 'sys2'))

    // index view has changed
    expect(diagrams1.index).not.toStrictEqual(diagrams2.index)
    // expect that sys2 view is the same
    expect(diagrams1.sys2).toStrictEqual(diagrams2.sys2)
  })

  it('does not return cached layout when only rank constraints change', async ({ expect, t }) => {
    await t.parse(`
      specification {
        element component
      }
      model {
        component sys1
        component sys2
        component sys3
        sys1 -> sys2
        sys2 -> sys3
      }
    `)
    const views = await t.parse(`
      views {
        view index {
          include *
        }
      }
    `)
    expect((await t.validateAll()).errors).toHaveLength(0)

    const before = await t.services.likec4.Views.layoutView({ viewId: 'index' as ViewId })
    expect(before?.dot).not.toContain('likec4_rankBlocks')

    await t.removeDocument(views)
    await t.parse(`
      views {
        view index {
          include *
          rank same { sys1, sys3 }
        }
      }
    `)
    expect((await t.validateAll()).errors).toHaveLength(0)

    const after = await t.services.likec4.Views.layoutView({ viewId: 'index' as ViewId })
    expect(after?.dot).toContain('likec4_rankBlocks=1')
  })

  it('does not return the layout of another graphviz engine', async ({ expect, t }) => {
    await t.validate(`
      specification {
        element component
      }
      model {
        component sys1
      }
      views {
        view index {
          include *
        }
      }
    `)
    const { Views, Layouter } = t.services.likec4
    const layout = vi.spyOn(Layouter, 'layout')
    const viewId = 'index' as ViewId
    await Views.layoutView({ viewId })
    await Views.layoutView({ viewId })
    expect(layout).toHaveBeenCalledTimes(1)

    vi.spyOn(Layouter.graphvizPort, 'name', 'get').mockReturnValue('binary')
    await Views.layoutView({ viewId })
    expect(layout).toHaveBeenCalledTimes(2)
  })

  it('viewsAsGraphvizOut returns the views of the project', async ({ expect }) => {
    const source = (name: string) => `
      specification {
        element component
      }
      model {
        component ${name}
      }
      views {
        view index {
          include *
        }
        view ${name}-view of ${name} {
          include *
        }
      }
    `
    await using t = await createMultiProjectTestServices({
      projectA: { model: source('alpha') },
      projectB: { model: source('beta') },
    })
    await t.validateAll()

    const views = t.services.likec4.Views
    const a = await views.viewsAsGraphvizOut('projectA' as ProjectId)
    const b = await views.viewsAsGraphvizOut('projectB' as ProjectId)

    expect(a.map(v => v.id).sort()).toEqual(['alpha-view', 'index'])
    expect(b.map(v => v.id).sort()).toEqual(['beta-view', 'index'])
    // the same id in both, but not the same view
    expect(a.find(v => v.id === 'index')?.dot).toContain('alpha')
    expect(b.find(v => v.id === 'index')?.dot).toContain('beta')
    // still cached
    expect(await views.viewsAsGraphvizOut('projectA' as ProjectId)).toBe(a)
  })
})
