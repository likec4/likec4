import type { LangiumDocument } from 'langium'
import { describe } from 'vitest'
import type { Position, WorkspaceEdit } from 'vscode-languageserver-types'
import { testFileScope as it } from '../test'

function positionOf(doc: LangiumDocument, needle: string, occurrence = 0): Position {
  const text = doc.textDocument.getText()
  let from = 0
  let idx = -1
  for (let i = 0; i <= occurrence; i++) {
    idx = text.indexOf(needle, from)
    if (idx < 0) {
      throw new Error(`Could not find occurrence ${occurrence} of ${JSON.stringify(needle)}`)
    }
    from = idx + needle.length
  }
  // Place cursor inside the token
  return doc.textDocument.positionAt(idx + 1)
}

function applyWorkspaceEdit(doc: LangiumDocument, edit: WorkspaceEdit | undefined): string {
  const edits = edit?.changes?.[doc.uri.toString()] ?? []
  const text = doc.textDocument.getText()
  const sorted = [...edits].sort((a, b) => {
    const startDiff = doc.textDocument.offsetAt(b.range.start) - doc.textDocument.offsetAt(a.range.start)
    if (startDiff !== 0) {
      return startDiff
    }
    return doc.textDocument.offsetAt(b.range.end) - doc.textDocument.offsetAt(a.range.end)
  })
  let result = text
  for (const textEdit of sorted) {
    const start = doc.textDocument.offsetAt(textEdit.range.start)
    const end = doc.textDocument.offsetAt(textEdit.range.end)
    result = result.slice(0, start) + textEdit.newText + result.slice(end)
  }
  return result
}

describe('LikeC4RenameProvider', () => {
  it('renames an inline-declared tag in a single document without duplicate edits', async ({ t, expect }) => {
    const doc = await t.addDocument(`
      specification {
        element component
      }
      model {
        component a {
          #legacy
        }
        component b {
          #legacy
        }
        a -> b #legacy
      }
      views {
        view index {
          include * where tag is #legacy
        }
      }
    `)
    await t.validateAll()

    const renameProvider = t.services.lsp.RenameProvider!
    const edit = await renameProvider.rename(doc, {
      textDocument: { uri: doc.uri.toString() },
      position: positionOf(doc, '#legacy', 0),
      newName: '#deprecated',
    })

    const docEdits = edit?.changes?.[doc.uri.toString()] ?? []
    expect(docEdits).toHaveLength(4)

    const updated = applyWorkspaceEdit(doc, edit)
    expect(updated).not.toContain('#legacy')
    expect(updated.match(/#deprecated/g)).toHaveLength(4)
  })

  it('renames an inline-declared tag across multiple documents regardless of which document initiates rename', async ({ t, expect }) => {
    const doc1 = await t.addDocument(`
      specification {
        element component
      }
      model {
        component a {
          #shared
        }
      }
    `)
    const doc2 = await t.addDocument(`
      model {
        component b {
          #shared
        }
      }
    `)
    const doc3 = await t.addDocument(`
      model {
        component c {
          #shared
        }
      }
      views {
        view index {
          include * where tag is #shared
        }
      }
    `)
    await t.validateAll()

    const renameProvider = t.services.lsp.RenameProvider!
    for (const initiator of [doc1, doc2, doc3]) {
      const edit = await renameProvider.rename(initiator, {
        textDocument: { uri: initiator.uri.toString() },
        position: positionOf(initiator, '#shared', 0),
        newName: '#common',
      })

      expect(edit?.changes?.[doc1.uri.toString()]).toHaveLength(1)
      expect(edit?.changes?.[doc2.uri.toString()]).toHaveLength(1)
      expect(edit?.changes?.[doc3.uri.toString()]).toHaveLength(2)

      expect(applyWorkspaceEdit(doc1, edit)).toContain('#common')
      expect(applyWorkspaceEdit(doc1, edit)).not.toContain('#shared')
      expect(applyWorkspaceEdit(doc2, edit)).toContain('#common')
      expect(applyWorkspaceEdit(doc2, edit)).not.toContain('#shared')
      expect(applyWorkspaceEdit(doc3, edit).match(/#common/g)).toHaveLength(2)
      expect(applyWorkspaceEdit(doc3, edit)).not.toContain('#shared')
    }
  })

  it('does not affect renames of non-tag symbols across multiple documents', async ({ t, expect }) => {
    const doc1 = await t.addDocument(`
      specification {
        element component
      }
      model {
        component api
        component web {
          -> api
        }
      }
    `)
    const doc2 = await t.addDocument(`
      model {
        component mobile {
          -> api
        }
      }
    `)
    await t.validateAll()

    const renameProvider = t.services.lsp.RenameProvider!
    const edit = await renameProvider.rename(doc1, {
      textDocument: { uri: doc1.uri.toString() },
      position: positionOf(doc1, 'api', 0),
      newName: 'backend',
    })

    expect(edit?.changes?.[doc1.uri.toString()]).toHaveLength(2)
    expect(edit?.changes?.[doc2.uri.toString()]).toHaveLength(1)

    expect(applyWorkspaceEdit(doc1, edit)).toContain('component backend')
    expect(applyWorkspaceEdit(doc1, edit)).toContain('-> backend')
    expect(applyWorkspaceEdit(doc2, edit)).toContain('-> backend')
  })
})
