import { describe } from 'vitest'
import { testFileScope as it } from '../test'

describe('CodeLensProvider', () => {
  it('offers to open, save and copy each view', async ({ expect, t }) => {
    const { document } = await t.validate(`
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
    const lenses = await t.services.lsp.CodeLensProvider!.provideCodeLens(document, {
      textDocument: { uri: document.uri.toString() },
    })
    const projectId = t.services.shared.workspace.ProjectsManager.ownerProjectId(document)

    expect(lenses?.map(l => [l.command?.title, l.command?.arguments])).toEqual([
      ['open preview', ['index', projectId]],
      ['save png', ['index', projectId]],
      ['copy png', ['index', projectId]],
    ])
  })
})
