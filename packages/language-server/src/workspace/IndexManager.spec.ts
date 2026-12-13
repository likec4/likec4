import { type LangiumDocument, TextDocument } from 'langium'
import { describe } from 'vitest'
import { createMultiProjectTestServices, testFileScope as it } from '../test'

const spec = `
  specification {
    element component
  }
`

// No Langium references to the docs below (the specification is in its own document),
// so only markdown refs can make them affected
const docs = `
  model {
    component docs {
      description '''
        Calls [[cloud.api]], see [[view:v1]]
      '''
    }
  }
`

const messagesOf = (doc: LangiumDocument) => (doc.diagnostics ?? []).map(d => d.message)

describe('IndexManager', () => {
  describe('isAffected by markdown refs', () => {
    it('revalidates markdown refs when the referenced model changes', async ({ t, expect }) => {
      await t.addDocument(spec)
      const model = await t.addDocument(`
        model {
          component cloud
        }
      `)
      const document = await t.addDocument(docs)
      await t.validateAll()
      expect(messagesOf(document)).toEqual([
        `Element 'cloud.api' not found`,
        `View 'v1' not found`,
      ])

      // Added in another document
      await t.edit(
        model,
        `
        model {
          component cloud {
            component api
          }
        }
        views {
          view v1 {}
        }
      `,
      )
      expect(messagesOf(document)).toEqual([])

      // Renamed
      await t.edit(
        model,
        `
        model {
          component cloud {
            component api2
          }
        }
        views {
          view v2 {}
        }
      `,
      )
      expect(messagesOf(document)).toEqual([
        `Element 'cloud.api' not found`,
        `View 'v1' not found`,
      ])

      // Added back, then the document is removed
      await t.edit(
        model,
        `
        model {
          component cloud {
            component api
          }
        }
        views {
          view v1 {}
        }
      `,
      )
      expect(messagesOf(document)).toEqual([])
      await t.removeDocument(model)
      expect(messagesOf(document)).toEqual([
        `Element 'cloud.api' not found`,
        `View 'v1' not found`,
      ])
    })

    it('does not revalidate documents of other projects', async ({ expect }) => {
      await using services = await createMultiProjectTestServices({
        project1: {
          spec,
          model: `
            model {
              component cloud
            }
          `,
          docs,
        },
        project2: {
          spec,
          docs,
          plain: `
            model {
              component other
            }
          `,
        },
      })
      const { project1, project2 } = services.projects
      const indexManager = services.services.shared.workspace.IndexManager
      await services.validateAll()

      const changed = new Set([project1.model.uri.toString()])
      expect(indexManager.isAffected(project1.docs, changed)).toBe(true)
      expect(indexManager.isAffected(project2.docs, changed)).toBe(false)
      // No `[[` in the text
      expect(indexManager.isAffected(project1.spec, changed)).toBe(false)

      const project2Diagnostics = project2.docs.diagnostics
      expect(messagesOf(project2.docs)).toEqual([
        `Element 'cloud.api' not found`,
        `View 'v1' not found`,
      ])

      const textDocuments = services.services.shared.workspace.TextDocuments!
      textDocuments.set(TextDocument.create(
        project1.model.uri.toString(),
        project1.model.textDocument.languageId,
        project1.model.textDocument.version + 1,
        `
          model {
            component cloud {
              component api
            }
          }
          views {
            view v1 {}
          }
        `,
      ))
      await services.services.shared.workspace.DocumentBuilder.update([project1.model.uri], [])

      expect(messagesOf(project1.docs)).toEqual([])
      // Not revalidated: the same diagnostics array
      expect(project2.docs.diagnostics).toBe(project2Diagnostics)
    })
  })

  describe('isAffected by specification tag declarations', () => {
    // The `#shared` use in `model` is a local inline declaration (no Langium reference
    // to specTag), so only the tag-declaration check in IndexManager can mark it affected
    // when specTag changes. The element kind comes from specKind, not from specTag.
    const setup = async () => {
      const services = await createMultiProjectTestServices({
        project1: {
          specKind: spec,
          specTag: `
            specification {
              tag other
            }
          `,
          model: `
            model {
              component cloud {
                #shared
              }
            }
          `,
        },
      })
      await services.validateAll()
      const { specTag, model } = services.projects.project1
      const indexManager = services.services.shared.workspace.IndexManager
      const textDocuments = services.services.shared.workspace.TextDocuments!
      const setFreshText = (content: string) =>
        textDocuments.set(TextDocument.create(
          specTag.uri.toString(),
          specTag.textDocument.languageId,
          specTag.textDocument.version + 1,
          content,
        ))
      return { specTag, model, indexManager, textDocuments, setFreshText }
    }

    it('invalidates conservatively when fresh text of a closed changed file is unavailable', async ({ expect }) => {
      const { specTag, model, indexManager, textDocuments } = await setup()
      // Closed file: no open-editor text, cached Langium text still says `tag other`
      expect(textDocuments.get(specTag.uri.toString())).toBeUndefined()
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })

    it('recognizes a compact declaration separated by a tab', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification { tag\tshared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })

    it('recognizes a declaration with a block comment between `tag` and its name', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification { tag /* note */ shared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
      setFreshText('specification { tag/*note*/shared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })

    it('recognizes a declaration with a line comment between `tag` and its name', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification { tag // note\nshared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })

    it('does not treat a tag name inside a comment as a declaration', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification { tag /* shared */ other }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(false)
    })

    it('invalidates conservatively when a block comment after `tag` is unterminated', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification { tag /* shared')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })

    it('recognizes a declaration after many adjacent block comments', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      // 30 adjacent comments: a combined whitespace/comment regex backtracks
      // exponentially on this input (seconds at ~26 copies), the forward scan is linear
      setFreshText(`specification { tag ${'/*x*/'.repeat(30)} shared }`)
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })

    it('does not invalidate after many adjacent comments with no matching tag', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText(`specification { tag ${'/*x*/'.repeat(30)} }`)
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(false)
      setFreshText(`specification { tag ${'/*x*/'.repeat(30)} other }`)
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(false)
    })

    it('invalidates conservatively when a block comment after many comments is unterminated', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText(`specification { tag ${'/*x*/'.repeat(30)} /* shared`)
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })

    it('recognizes a declaration after a line comment containing `tag`', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification {\n  // tag\n  tag shared\n}')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
      setFreshText('specification { // tag shared\n tag other }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(false)
    })

    it('recognizes a declaration after a block comment containing `tag`', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification { /* tag */ tag shared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
      setFreshText('specification { /* tag shared */ tag other }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(false)
      setFreshText('specification { tag /* tag */ shared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })

    it('does not invalidate when fresh text declares no matching tag', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification { tag other }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(false)
    })

    it('does not treat `//` or `/*` inside quoted strings as comments', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification { element service { description "https://example.com" } tag shared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
      setFreshText('specification { element service { description \'/* not a comment\' } tag shared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
      setFreshText('specification { element service { description "escaped \\" // still string" } tag shared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })

    it('skips multiline triple-quoted strings before checking for comments or tags', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText(`specification { element service { description '''https://example.com /* x''' } tag shared }`)
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
      setFreshText('specification { element service { description """https://example.com /* x""" } tag shared }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
      setFreshText('specification { element service { description "tag shared" } tag other }')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(false)
    })

    it('invalidates conservatively when a quoted string is unterminated', async ({ expect }) => {
      const { specTag, model, indexManager, setFreshText } = await setup()
      setFreshText('specification { element service { description "https://example.com')
      expect(indexManager.isAffected(model, new Set([specTag.uri.toString()]))).toBe(true)
    })
  })
})
