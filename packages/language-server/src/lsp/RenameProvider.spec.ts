import type { LangiumDocument } from 'langium'
import { TextDocument } from 'langium'
import { describe, expect } from 'vitest'
import { type TestServices as Services, testFileScope as it } from '../test'

const specSource = `
specification {
  element component
  tag t1
}
`

const modelSource = `
model {
  component cloud {
    #t1
    component api {
      #t1
    }
    component ui {
      -> api {
        #t1
      }
    }
  }
}
views {
  view index {
    include * where tag is #t1
    style element.tag = #t1 {
      color red
    }
  }
}
`

/**
 * Renames at the offset of `needle` and returns the edited text of every document
 */
async function renameAt(
  t: Services,
  documents: LangiumDocument[],
  document: LangiumDocument,
  needle: string,
  newName: string,
  delta = 0,
) {
  const index = document.textDocument.getText().indexOf(needle)
  expect(index, `needle ${needle}`).toBeGreaterThanOrEqual(0)
  const edit = await t.services.lsp.RenameProvider!.rename(document, {
    textDocument: { uri: document.uri.toString() },
    position: document.textDocument.positionAt(index + delta),
    newName,
  })
  return documents.map(doc => TextDocument.applyEdits(doc.textDocument, edit?.changes?.[doc.uri.toString()] ?? []))
}

describe('LikeC4RenameProvider', () => {
  const renamedSpec = specSource.replace('tag t1', 'tag tagnew')
  const renamedModel = modelSource.replaceAll('#t1', '#tagnew')

  it('renames tag from declaration and keeps # in references', async ({ t, expect }) => {
    const spec = await t.addDocument(specSource)
    const model = await t.addDocument(modelSource)
    await t.validateAll()

    const texts = await renameAt(t, [spec, model], spec, 'tag t1', 'tagnew', 'tag '.length)
    expect(texts).toEqual([renamedSpec, renamedModel])
  })

  it('renames tag from reference and drops # in declaration', async ({ t, expect }) => {
    const spec = await t.addDocument(specSource)
    const model = await t.addDocument(modelSource)
    await t.validateAll()

    const texts = await renameAt(t, [spec, model], model, 'tag is #t1', '#tagnew', 'tag is #'.length)
    expect(texts).toEqual([renamedSpec, renamedModel])
  })

  it('renamed tag is valid', async ({ t, expect }) => {
    await t.addDocument(renamedSpec)
    await t.addDocument(renamedModel)
    const { errors } = await t.validateAll()
    expect(errors).toEqual([])
  })

  it('renames element kind', async ({ t, expect }) => {
    const spec = await t.addDocument(specSource)
    const model = await t.addDocument(modelSource)
    await t.validateAll()

    const texts = await renameAt(t, [spec, model], spec, 'element component', 'service', 'element '.length)
    expect(texts).toEqual([
      specSource.replace('element component', 'element service'),
      modelSource.replaceAll('component ', 'service '),
    ])
  })

  it('renames element', async ({ t, expect }) => {
    const spec = await t.addDocument(specSource)
    const model = await t.addDocument(modelSource)
    await t.validateAll()

    const texts = await renameAt(t, [spec, model], model, '-> api', 'backend', '-> '.length)
    expect(texts).toEqual([
      specSource,
      modelSource.replace('component api', 'component backend').replace('-> api', '-> backend'),
    ])
  })
})
