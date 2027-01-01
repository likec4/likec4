import type { LangiumDocument } from 'langium'
import type { LocationLink } from 'vscode-languageserver'
import { isOperationCancelled, TextDocument } from 'langium'
import { describe, expect } from 'vitest'
import { type TestServices as Services, createMultiProjectTestServices, mockMethod, testFileScope as it } from '../test'

const modelSource = `
  specification {
    element component
  }
  model {
    component cloud {
      component backend {
        component api
      }
    }
  }
  views {
    view index {
      include *
    }
  }
`

/**
 * Requests definition at the given offset of `needle` in the document
 */
async function definitionAt(t: Services, document: LangiumDocument, needle: string, delta = 0) {
  const text = document.textDocument.getText()
  const index = text.indexOf(needle)
  expect(index, `needle ${needle}`).toBeGreaterThanOrEqual(0)
  const position = document.textDocument.positionAt(index + delta)
  return await t.services.lsp.DefinitionProvider!.getDefinition(document, {
    textDocument: { uri: document.uri.toString() },
    position,
  })
}

/**
 * Location link with the document text at its ranges
 */
function describeLinks(t: Services, source: LangiumDocument, links: LocationLink[] | undefined) {
  return links?.map(link => {
    const target = t.services.shared.workspace.LangiumDocuments.all.find(d => d.uri.toString() === link.targetUri)
    return {
      targetUri: link.targetUri,
      selection: target?.textDocument.getText(link.targetSelectionRange),
      range: target?.textDocument.getText(link.targetRange).split('\n')[0],
      origin: link.originSelectionRange ? source.textDocument.getText(link.originSelectionRange) : undefined,
    }
  })
}

describe('LikeC4DefinitionProvider', () => {
  it('resolves element refs in markdown', async ({ t, expect }) => {
    const document = await t.addDocument(`
      ${modelSource}
      model {
        component docs {
          description '''
            Calls [[cloud]] and [[cloud.backend.api|API]]
          '''
        }
      }
    `)
    await t.validateAll()

    // cursor on the first [
    let links = await definitionAt(t, document, '[[cloud]]')
    expect(describeLinks(t, document, links)).toEqual([
      {
        targetUri: document.uri.toString(),
        selection: 'cloud',
        range: 'component cloud {',
        origin: 'cloud',
      },
    ])

    // nested element, cursor on the label
    links = await definitionAt(t, document, '[[cloud.backend.api|API]]', 22)
    expect(describeLinks(t, document, links)).toEqual([
      {
        targetUri: document.uri.toString(),
        selection: 'api',
        range: 'component api',
        origin: 'cloud.backend.api',
      },
    ])

    // cursor right after ]]
    links = await definitionAt(t, document, '[[cloud.backend.api|API]]', '[[cloud.backend.api|API]]'.length)
    expect(links).toHaveLength(1)
  })

  it('resolves element declared in another document', async ({ t, expect }) => {
    const modelDoc = await t.addDocument(modelSource)
    const document = await t.addDocument(`
      model {
        component docs {
          description """
            See [[cloud.backend]]
          """
        }
      }
    `)
    await t.validateAll()

    const links = await definitionAt(t, document, '[[cloud.backend]]', 5)
    expect(describeLinks(t, document, links)).toEqual([
      {
        targetUri: modelDoc.uri.toString(),
        selection: 'backend',
        range: 'component backend {',
        origin: 'cloud.backend',
      },
    ])
  })

  it('resolves view refs', async ({ t, expect }) => {
    const document = await t.addDocument(`
      ${modelSource}
      model {
        component docs {
          description '''See [[view:index|Index]]'''
        }
      }
    `)
    await t.validateAll()

    // cursor on the namespace
    const links = await definitionAt(t, document, '[[view:index', 3)
    expect(describeLinks(t, document, links)).toEqual([
      {
        targetUri: document.uri.toString(),
        selection: 'index',
        range: 'view index {',
        origin: 'index',
      },
    ])
  })

  it('returns nothing for missing targets and unknown namespaces', async ({ t, expect }) => {
    const document = await t.addDocument(`
      ${modelSource}
      model {
        component docs {
          description '''[[cloud.missing]] [[view:missing]] [[foo:cloud]]'''
        }
      }
    `)
    await t.validateAll()

    expect(await definitionAt(t, document, '[[cloud.missing]]', 4)).toBeUndefined()
    expect(await definitionAt(t, document, '[[view:missing]]', 8)).toBeUndefined()
    expect(await definitionAt(t, document, '[[foo:cloud]]', 7)).toBeUndefined()
  })

  it('falls back to the default behaviour outside refs', async ({ t, expect }) => {
    const document = await t.addDocument(`
      ${modelSource}
      model {
        component docs {
          description '''Not a ref: cloud'''
        }
        docs -> cloud.backend
      }
    `)
    await t.validateAll()

    // inside markdown, not on a ref
    expect(await definitionAt(t, document, 'Not a ref: cloud', 12)).toBeUndefined()

    // element reference in the relation
    const links = await definitionAt(t, document, 'docs -> cloud.backend', 'docs -> cloud.'.length)
    expect(describeLinks(t, document, links)).toEqual([
      {
        targetUri: document.uri.toString(),
        selection: 'backend',
        range: 'component backend {',
        origin: 'backend',
      },
    ])
  })

  describe('project name of an import', () => {
    const configs: Record<string, string> = {
      '/test/workspace/src/shared/likec4.config.json': `{
  "name": "shared"
}`,
      // with comments and without quotes, as JSON5 allows
      '/test/workspace/src/one/.likec4rc': `{
  // the project
  name: 'one',
  dependencies: {
    other: '../other',
    'common': '../shared',
  },
}`,
      '/test/workspace/src/script/likec4.config.ts': `export default { name: 'script' }`,
    }

    async function setup() {
      const t = await createMultiProjectTestServices({})
      const readFile = mockMethod(t.services.shared.workspace.FileSystemProvider, 'readFile')
        .mockImplementation(async uri => configs[uri.path] ?? '')
      const register = (name: string, file: string, dependencies?: Record<string, string>) =>
        t.projectsManager.registerProject({
          config: { name, ...(dependencies && { dependencies }) },
          configUri: `file:///test/workspace/src/${name}/${file}`,
        })
      await register('shared', 'likec4.config.json')
      await register('script', 'likec4.config.ts')
      await register('one', '.likec4rc', { common: '../shared' })

      const definition = async (source: string, needle: string) => {
        const document = await t.addDocument(`one/${needle.replaceAll(/\W/g, '')}.c4`, source)
        await t.validateAll()
        const position = document.textDocument.positionAt(source.indexOf(needle) + 2)
        const links = await t.services.lsp.DefinitionProvider!.getDefinition(document, {
          textDocument: { uri: document.uri.toString() },
          position,
        })
        return links?.map(link => {
          const path = link.targetUri.replace('file://', '')
          const config = TextDocument.create(link.targetUri, 'json', 0, configs[path] ?? '')
          return {
            config: path.replace('/test/workspace/src/', ''),
            at: config.getText(link.targetSelectionRange),
            line: link.targetSelectionRange.start.line,
            origin: document.textDocument.getText(link.originSelectionRange),
          }
        })
      }
      return { t, definition, readFile }
    }

    it('leads to the entry in dependencies of the importing project', async ({ expect }) => {
      const { t, definition } = await setup()
      await using _ = t

      expect(await definition(`import { api } from 'common'`, `'common'`)).toEqual([
        { config: 'one/.likec4rc', at: 'common', line: 5, origin: `'common'` },
      ])
    })

    it('leads to the name in the config of the imported project', async ({ expect }) => {
      const { t, definition } = await setup()
      await using _ = t

      expect(await definition(`import { api } from "shared"`, `"shared"`)).toEqual([
        { config: 'shared/likec4.config.json', at: 'name', line: 1, origin: `"shared"` },
      ])
    })

    it('leads to the start of a config that is a script', async ({ expect }) => {
      const { t, definition } = await setup()
      await using _ = t

      expect(await definition(`import { api } from 'script'`, `'script'`)).toEqual([
        { config: 'script/likec4.config.ts', at: '', line: 0, origin: `'script'` },
      ])
    })

    it('stops when the request is cancelled', async ({ expect }) => {
      const { t, readFile } = await setup()
      await using _ = t
      const source = `import { api } from 'common'`
      const document = await t.addDocument('one/cancelled.c4', source)
      await t.validateAll()
      readFile.mockClear()
      const request = (isCancellationRequested: boolean) =>
        t.services.lsp.DefinitionProvider!.getDefinition(
          document,
          { textDocument: { uri: document.uri.toString() }, position: document.textDocument.positionAt(22) },
          { isCancellationRequested, onCancellationRequested: () => ({ dispose() {} }) },
        )

      await expect(request(true)).rejects.toSatisfy(isOperationCancelled)
      // the config is not read for a request that is cancelled already
      expect(readFile).not.toHaveBeenCalled()

      await expect(request(false)).resolves.toHaveLength(1)
      expect(readFile).toHaveBeenCalledTimes(1)
    })

    it('leads nowhere from the default project and from an unknown name', async ({ expect }) => {
      const { t, definition } = await setup()
      await using _ = t

      expect(await definition(`import { api } from 'default'`, `'default'`)).toBeUndefined()
      expect(await definition(`import { api } from 'unknown'`, `'unknown'`)).toBeUndefined()
    })
  })
})
