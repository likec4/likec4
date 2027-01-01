import { AstUtils } from 'langium'
import { describe, it } from 'vitest'
import { URI } from 'vscode-uri'
import { isProjectManifest } from '../likec4lib'
import { createMultiProjectTestServices } from '../test'

/**
 * The project name of an import is linked to a project manifest, a document kept in memory.
 * The editor has nothing to show for it, so no request may lead there.
 */
describe('project manifest stays out of the editor', () => {
  const spec = `specification { element component }`

  async function setup() {
    const t = await createMultiProjectTestServices({})
    const register = (name: string, dependencies?: Record<string, string>) =>
      t.projectsManager.registerProject({
        config: { name, ...(dependencies && { dependencies }) },
        configUri: `file:///test/workspace/src/${name}/likec4.config.json`,
      })
    await register('shared')
    await register('one', { common: '../shared' })
    await register('two')

    await t.addDocument('shared/model.c4', `${spec} model { component api }`)
    // by the name from dependencies, twice, and by the name of the project
    const source = `import { api } from 'common'`
    const document = await t.addDocument('one/a.c4', source)
    await t.addDocument('one/b.c4', source)
    const byProjectName = await t.addDocument('two/a.c4', `import { api } from 'shared'`)
    await t.validateAll()

    const at = (needle: string, doc = document) => ({
      textDocument: { uri: doc.uri.toString() },
      position: doc.textDocument.positionAt(doc.textDocument.getText().indexOf(needle) + 2),
    })
    const inWorkspace = (uri: string) => uri.replace('file:///test/workspace/src/', '')
    return { t, document, byProjectName, at, inWorkspace }
  }

  it('is linked, so there is something to leave out', async ({ expect }) => {
    const { t, document, byProjectName } = await setup()
    await using _ = t

    for (const doc of [document, byProjectName]) {
      expect(doc.diagnostics ?? []).toEqual([])
      const targets = doc.references.flatMap(ref => 'ref' in ref && ref.ref ? [ref.ref] : [])
      expect(targets.some(node => isProjectManifest(AstUtils.getDocument(node).uri))).toBe(true)
    }
  })

  it('references to a project are its imports, without the declaration', async ({ expect }) => {
    const { t, document, byProjectName, at, inWorkspace } = await setup()
    await using _ = t
    const references = t.services.lsp.ReferencesProvider!

    const byDependency = await references.findReferences(document, {
      ...at(`'common'`),
      context: { includeDeclaration: true },
    })
    expect(byDependency.map(location => inWorkspace(location.uri)).sort()).toEqual(['one/a.c4', 'one/b.c4'])

    const byName = await references.findReferences(byProjectName, {
      ...at(`'shared'`, byProjectName),
      context: { includeDeclaration: true },
    })
    expect(byName.map(location => inWorkspace(location.uri))).toEqual(['two/a.c4'])
  })

  it('the name is not renamed from a source file', async ({ expect }) => {
    const { t, document, byProjectName, at } = await setup()
    await using _ = t
    const rename = t.services.lsp.RenameProvider!

    expect(await rename.prepareRename(document, at(`'common'`))).toBeUndefined()
    expect(await rename.rename(document, { ...at(`'common'`), newName: 'renamed' })).toBeUndefined()
    expect(await rename.rename(byProjectName, { ...at(`'shared'`, byProjectName), newName: 'renamed' }))
      .toBeUndefined()

    // the imported element still is
    expect(await rename.prepareRename(document, at('api'))).toBeDefined()
  })

  it('has no workspace symbols', async ({ expect }) => {
    const { t } = await setup()
    await using _ = t

    const symbols = await t.services.shared.lsp.WorkspaceSymbolProvider!.getSymbols({ query: '' })
    expect(symbols.map(symbol => symbol.name)).toContain('api')
    expect(symbols.filter(symbol => isProjectManifest(URI.parse(symbol.location.uri)))).toEqual([])
  })
})
