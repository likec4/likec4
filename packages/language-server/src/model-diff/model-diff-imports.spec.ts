import type { DiffId, ProjectId } from '@likec4/core'
import { describe, it } from 'vitest'
import { TextDocument } from 'vscode-languageserver-textdocument'
import { createMultiProjectTestServices } from '../test'
import { DocumentEdits } from './text-edits'

describe('ModelDiffs cross-project imports', () => {
  it('preserves cross-project imports when applying a diff into destination files', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      shared: {
        'model.c4': `
          specification {
            element system
            element component
          }
          model {
            provider = system 'Provider' {
              api = component 'API'
            }
          }
        `,
      },
      orders: {
        'model.c4': `
          specification {
            element system
            element component
          }
          model {
            orders = system 'Orders' {
              worker = component 'Worker'
            }
          }
        `,
        'views.c4': `
          views {
            view index {
              include *
            }
          }
        `,
        'diff.c4': `
          import { provider } from 'shared'

          diff addProvider {
            add {
              orders.worker -> provider.api 'calls'
              provider -> orders.worker 'notifies'
            }
            views {
              dynamic view providerFlow {
                orders.worker -> provider.api 'calls'
              }
            }
          }
        `,
      },
    })

    const { errors } = await t.validateAll()
    expect(errors).toEqual([])

    const projectId = 'orders' as ProjectId
    const edits = new DocumentEdits()
    await t.services.likec4.ModelDiffs.addEdits(edits, 'addProvider' as DiffId, 'apply', projectId)
    const workspaceEdit = edits.toWorkspaceEdit()

    const docs = t.services.shared.workspace.LangiumDocuments.projectDocuments(projectId).toArray()
    const updated = Object.fromEntries(
      docs.map(doc => {
        const name = doc.uri.path.split('/').at(-1)!
        const text = TextDocument.applyEdits(doc.textDocument, workspaceEdit.changes?.[doc.uri.toString()] ?? [])
        return [name, text]
      }),
    )

    expect(updated['model.c4']).toContain(`import { provider } from 'shared'`)
    expect(updated['views.c4']).toContain(`import { provider } from 'shared'`)
    expect(updated['diff.c4']?.trim()).toBe('')

    await using after = await createMultiProjectTestServices({
      shared: {
        'model.c4': `
          specification {
            element system
            element component
          }
          model {
            provider = system 'Provider' {
              api = component 'API'
            }
          }
        `,
      },
      orders: updated,
    })

    const afterValidation = await after.validateAll()
    expect(afterValidation.errors).toEqual([])
  })

  it('appends missing symbols to an existing import statement and does not write into imported project files', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      shared: {
        'model.c4': `
          specification {
            element system
            element component
          }
          model {
            auth = system 'Auth'
            provider = system 'Provider' {
              api = component 'API'
            }
          }
        `,
      },
      orders: {
        'model.c4': `
          import { auth } from 'shared'
          specification {
            element system
            element component
          }
          model {
            orders = system 'Orders' {
              worker = component 'Worker'
            }
            orders.worker -> auth 'authenticates'
          }
        `,
        'diff.c4': `
          import { provider } from 'shared'
          diff addProviderApi {
            add {
              provider.api -> orders.worker 'pushes'
            }
          }
        `,
      },
    })

    const { errors } = await t.validateAll()
    expect(errors).toEqual([])

    const projectId = 'orders' as ProjectId
    const edits = new DocumentEdits()
    await t.services.likec4.ModelDiffs.addEdits(edits, 'addProviderApi' as DiffId, 'apply', projectId)
    const workspaceEdit = edits.toWorkspaceEdit()

    // Ensure shared project's document was not modified
    const sharedDocs = t.services.shared.workspace.LangiumDocuments.projectDocuments('shared' as ProjectId).toArray()
    for (const doc of sharedDocs) {
      expect(workspaceEdit.changes?.[doc.uri.toString()] ?? []).toEqual([])
    }

    const docs = t.services.shared.workspace.LangiumDocuments.projectDocuments(projectId).toArray()
    const updated = Object.fromEntries(
      docs.map(doc => {
        const name = doc.uri.path.split('/').at(-1)!
        const text = TextDocument.applyEdits(doc.textDocument, workspaceEdit.changes?.[doc.uri.toString()] ?? [])
        return [name, text]
      }),
    )

    expect(updated['model.c4']).toContain(`import { auth, provider } from 'shared'`)
    expect(updated['model.c4']).toContain(`provider.api -> orders.worker 'pushes'`)
  })
})

describe('ModelDiffs import regressions', () => {
  it('keeps the import used by a diff item merged into a model block in the same file', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      shared: {
        'model.c4': `
          specification {
            element system
          }
          model {
            provider = system 'Provider'
          }
        `,
      },
      orders: {
        'diff.c4': `
          import { provider } from 'shared'

          specification {
            element system
          }
          model {
            orders = system 'Orders'
          }

          diff linkProvider {
            add {
              orders -> provider 'calls'
            }
          }
        `,
      },
    })

    const { errors } = await t.validateAll()
    expect(errors).toEqual([])

    const projectId = 'orders' as ProjectId
    const edits = new DocumentEdits()
    await t.services.likec4.ModelDiffs.addEdits(edits, 'linkProvider' as DiffId, 'apply', projectId)
    const workspaceEdit = edits.toWorkspaceEdit()

    const [doc] = t.services.shared.workspace.LangiumDocuments.projectDocuments(projectId).toArray()
    const updated = TextDocument.applyEdits(doc!.textDocument, workspaceEdit.changes?.[doc!.uri.toString()] ?? [])

    expect(updated).toContain(`import { provider } from 'shared'`)
    expect(updated).toContain(`orders -> provider 'calls'`)
  })

  it('refuses to apply when an imported name would shadow a root element of the project', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      shared: {
        'model.c4': `
          specification {
            element system
          }
          model {
            provider = system 'Shared Provider'
          }
        `,
      },
      orders: {
        'model.c4': `
          specification {
            element system
          }
          model {
            orders = system 'Orders'
            provider = system 'Local Provider'
          }
        `,
        'diff.c4': `
          import { provider } from 'shared'

          diff linkProvider {
            add {
              orders -> provider 'calls'
            }
          }
        `,
      },
    })

    const projectId = 'orders' as ProjectId
    const applyErrors: string[] = []
    await t.services.likec4.ModelDiffs.addEdits(
      new DocumentEdits(),
      'linkProvider' as DiffId,
      'apply',
      projectId,
      applyErrors,
    )

    expect(applyErrors).toEqual([expect.stringContaining('"provider"')])
  })

  it('writes project names with quotes as valid import statements', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      'shared\'lib': {
        'model.c4': `
          specification {
            element system
          }
          model {
            provider = system 'Provider'
          }
        `,
      },
      orders: {
        'model.c4': `
          specification {
            element system
          }
          model {
            orders = system 'Orders'
          }
        `,
        'diff.c4': `
          import { provider } from 'shared\\'lib'

          diff linkProvider {
            add {
              orders -> provider 'calls'
            }
          }
        `,
      },
    })

    const { errors } = await t.validateAll()
    expect(errors).toEqual([])

    const projectId = 'orders' as ProjectId
    const edits = new DocumentEdits()
    await t.services.likec4.ModelDiffs.addEdits(edits, 'linkProvider' as DiffId, 'apply', projectId)
    const workspaceEdit = edits.toWorkspaceEdit()

    const docs = t.services.shared.workspace.LangiumDocuments.projectDocuments(projectId).toArray()
    const updated = Object.fromEntries(
      docs.map(doc => [
        doc.uri.path.split('/').at(-1)!,
        TextDocument.applyEdits(doc.textDocument, workspaceEdit.changes?.[doc.uri.toString()] ?? []),
      ]),
    )

    await using after = await createMultiProjectTestServices({
      'shared\'lib': {
        'model.c4': `
          specification {
            element system
          }
          model {
            provider = system 'Provider'
          }
        `,
      },
      orders: updated,
    })
    const afterValidation = await after.validateAll()
    expect(afterValidation.errors).toEqual([])
  })
})
