import type { DiffId, ProjectId } from '@likec4/core'
import { URI } from 'langium'
import { describe, it } from 'vitest'
import { createMultiProjectTestServices } from '../test'

describe('ModelDiffs protected files and destination config', () => {
  it('excludes files matching modelDiffs.excludeFromApply and writes to the non-protected file', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({})
    await t.projectsManager.registerProject({
      config: {
        name: 'app',
        modelDiffs: {
          excludeFromApply: ['generated/**'],
        },
      },
      folderUri: URI.parse('file:///test/workspace/src/app'),
    })

    await t.addDocument(
      'app/generated/large.c4',
      `
        specification {
          element system
        }
        model {
          a = system 'A'
          b = system 'B'
          c = system 'C'
        }
      `,
    )
    await t.addDocument(
      'app/handwritten.c4',
      `
        model {
          portal = system 'Portal'
        }
      `,
    )
    await t.addDocument(
      'app/diff.c4',
      `
        diff addBilling {
          add {
            billing = system 'Billing'
          }
        }
      `,
    )

    const { errors } = await t.validateAll()
    expect(errors).toEqual([])

    const preview = await t.services.likec4.ModelEdits.preview(
      { type: 'apply-diff', diffId: 'addBilling' as DiffId, action: 'apply' },
      'app' as ProjectId,
    )
    if ('error' in preview) {
      throw new Error(preview.error)
    }

    const modifiedUris = preview.documents.map(d => d.uri)
    expect(modifiedUris.some(u => u.endsWith('generated/large.c4'))).toBe(false)
    const handwritten = preview.documents.find(d => d.uri.endsWith('handwritten.c4'))
    expect(handwritten?.after).toContain(`billing = system 'Billing'`)
  })

  it('fails safely when multiple non-protected model files exist and defaultModelFile is not configured', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      app: {
        'a.c4': `
          specification { element system }
          model { a = system 'A' }
        `,
        'b.c4': `
          model { b = system 'B' }
        `,
        'diff.c4': `
          diff addC {
            add {
              c = system 'C'
            }
          }
        `,
      },
    })

    const preview = await t.services.likec4.ModelEdits.preview(
      { type: 'apply-diff', diffId: 'addC' as DiffId, action: 'apply' },
      'app' as ProjectId,
    )
    expect('error' in preview).toBe(true)
    if ('error' in preview) {
      expect(preview.error).toContain('Ambiguous model destination')
      expect(preview.error).toContain('a.c4')
      expect(preview.error).toContain('b.c4')
      expect(preview.error).toContain('modelDiffs.defaultModelFile')
    }
  })

  it('routes to configured defaultModelFile and defaultViewsFile when multiple files exist', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({})
    await t.projectsManager.registerProject({
      config: {
        name: 'app',
        modelDiffs: {
          defaultModelFile: 'b.c4',
          defaultViewsFile: 'views-b.c4',
        },
      },
      folderUri: URI.parse('file:///test/workspace/src/app'),
    })

    await t.addDocument(
      'app/a.c4',
      `
        specification { element system }
        model { a = system 'A' }
      `,
    )
    await t.addDocument(
      'app/b.c4',
      `
        model { b = system 'B' }
      `,
    )
    await t.addDocument(
      'app/views-a.c4',
      `
        views {
          view indexA { include * }
        }
      `,
    )
    await t.addDocument(
      'app/views-b.c4',
      `
        views {
          view indexB { include * }
        }
      `,
    )
    await t.addDocument(
      'app/diff.c4',
      `
        diff addC {
          add {
            c = system 'C'
          }
          views {
            dynamic view flowC {
              a -> c 'calls'
            }
          }
        }
      `,
    )

    const preview = await t.services.likec4.ModelEdits.preview(
      { type: 'apply-diff', diffId: 'addC' as DiffId, action: 'apply' },
      'app' as ProjectId,
    )
    if ('error' in preview) {
      throw new Error(preview.error)
    }

    expect(preview.documents.find(d => d.uri.endsWith('/b.c4'))?.after).toContain(`c = system 'C'`)
    expect(preview.documents.find(d => d.uri.endsWith('/views-b.c4'))?.after).toContain(`dynamic view flowC`)
    expect(preview.documents.some(d => d.uri.endsWith('/a.c4'))).toBe(false)
    expect(preview.documents.some(d => d.uri.endsWith('/views-a.c4'))).toBe(false)
  })

  it('refuses to apply when extending or removing an element in a protected file', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({})
    await t.projectsManager.registerProject({
      config: {
        name: 'app',
        modelDiffs: {
          excludeFromApply: ['generated/**'],
        },
      },
      folderUri: URI.parse('file:///test/workspace/src/app'),
    })

    await t.addDocument(
      'app/generated/core.c4',
      `
        specification { element system element component }
        model {
          core = system 'Core'
        }
      `,
    )
    await t.addDocument(
      'app/diff.c4',
      `
        diff extendCore {
          add {
            extend core {
              worker = component 'Worker'
            }
          }
        }
      `,
    )

    const { errors } = await t.validateAll()
    expect(errors).toEqual([])

    const preview = await t.services.likec4.ModelEdits.preview(
      { type: 'apply-diff', diffId: 'extendCore' as DiffId, action: 'apply' },
      'app' as ProjectId,
    )
    expect('error' in preview).toBe(true)
    if ('error' in preview) {
      expect(preview.error).toContain('Cannot modify protected file')
      expect(preview.error).toContain('generated/core.c4')
    }
  })
})
