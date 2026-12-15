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
})
