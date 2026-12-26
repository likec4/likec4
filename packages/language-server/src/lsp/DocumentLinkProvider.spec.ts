import type { LikeC4LangiumDocument } from '../ast'
import type { LikeC4Services } from '../module'
import type { LikeC4DocumentLinkProvider } from './DocumentLinkProvider'
import { ProjectId } from '@likec4/core'
import { beforeAll, describe, it } from 'vitest'
import { createMultiProjectTestServices, createTestServices } from '../test'

describe('DocumentLinkProvider', () => {
  describe('single project', () => {
    let services: LikeC4Services
    let doc: LikeC4LangiumDocument
    let documentLinkProvider: LikeC4DocumentLinkProvider

    beforeAll(async () => {
      const test = createTestServices({ workspace: 'vscode-vfs://host/virtual' })
      services = test.services
      documentLinkProvider = services.lsp.DocumentLinkProvider
      doc = await test.parse(
        `
      specification {
        element component
      }
    `,
        'dir1/doc.c4',
      )
    })

    it('test should have correct doc uri and workspace uri', ({ expect }) => {
      expect(services.shared.workspace.WorkspaceManager.workspaceURL.toString()).toBe(
        'vscode-vfs://host/virtual',
      )
      expect(doc.uri.toString()).toBe('vscode-vfs://host/virtual/src/dir1/doc.c4')
    })

    it('should return the link unchanged if it has a protocol', ({ expect }) => {
      const link = 'http://example.com/link'
      expect(documentLinkProvider.resolveLink(doc, link)).toBe(link)
      expect(documentLinkProvider.relativeLink(doc, link)).toBe(null)
    })

    it('should resolve a relative link against the document URI', ({ expect }) => {
      const link = './relative/link#fragment'
      expect(documentLinkProvider.resolveLink(doc, link))
        .toBe('vscode-vfs://host/virtual/src/dir1/relative/link#fragment')
      expect(documentLinkProvider.relativeLink(doc, link))
        .toBe('src/dir1/relative/link#fragment')
    })

    it('should resolve a parent relative link against the document URI', ({ expect }) => {
      const link = '../dir2/link?query=1#L1=22'
      expect(documentLinkProvider.resolveLink(doc, link))
        .toBe('vscode-vfs://host/virtual/src/dir2/link?query=1#L1=22')
      expect(documentLinkProvider.relativeLink(doc, link))
        .toBe('src/dir2/link?query=1#L1=22')
    })

    it('should keep link if has leading slash', ({ expect }) => {
      const link = '/root'
      expect(documentLinkProvider.resolveLink(doc, link)).toBe(link)
      expect(documentLinkProvider.relativeLink(doc, link)).toBe('root')
    })
    it('should keep link if has leading slash and relative after', ({ expect }) => {
      const link = '/../../root'
      expect(documentLinkProvider.resolveLink(doc, link)).toBe(link)
      expect(documentLinkProvider.relativeLink(doc, link)).toBe('../../root')
    })

    it('should keep a link with quary and hash if has leading slash', ({ expect }) => {
      const link = '/root/a/b/c/link?query=1#L1=22'
      expect(documentLinkProvider.resolveLink(doc, link)).toBe(link)
      expect(documentLinkProvider.relativeLink(doc, link)).toBe('root/a/b/c/link?query=1#L1=22')
    })

    it('should resolve a link by its declaring document source path', ({ expect }) => {
      expect(documentLinkProvider.resolveLinkBySourcePath(undefined, 'src/dir1/doc.c4', './relative/link#fragment'))
        .toBe('vscode-vfs://host/virtual/src/dir1/relative/link#fragment')
      expect(documentLinkProvider.resolveLinkBySourcePath(undefined, 'src/dir1/missing.c4', './relative/link'))
        .toBe(null)
    })
  })

  describe('multi project', () => {
    let services: LikeC4Services
    let doc: LikeC4LangiumDocument
    let documentLinkProvider: LikeC4DocumentLinkProvider

    beforeAll(async () => {
      const test = await createMultiProjectTestServices({
        project1: {
          'dir1/doc1': `
          specification {
            element component
          }
        `,
        },
      })
      services = test.services
      documentLinkProvider = services.lsp.DocumentLinkProvider
      doc = test.projects.project1['dir1/doc1']
    })

    it('test should have correct doc uri and workspace uri', ({ expect }) => {
      expect(services.shared.workspace.WorkspaceManager.workspaceURL.toString()).toBe(
        'file:///test/workspace',
      )
      expect(doc.uri.toString()).toBe('file:///test/workspace/src/project1/dir1/doc1.c4')
    })

    it('should return the link unchanged if it has a protocol', ({ expect }) => {
      const link = 'http://example.com/link'
      expect(documentLinkProvider.resolveLink(doc, link)).toBe(link)
      expect(documentLinkProvider.relativeLink(doc, link)).toBe(null)
    })

    it('should resolve a relative link against the document URI', ({ expect }) => {
      const link = './relative/link#fragment'
      expect(documentLinkProvider.resolveLink(doc, link))
        .toBe('file:///test/workspace/src/project1/dir1/relative/link#fragment')
      expect(documentLinkProvider.relativeLink(doc, link))
        .toBe('dir1/relative/link#fragment')
    })

    it('should resolve a parent relative link against the document URI', ({ expect }) => {
      const link = '../dir2/link?query=1#L1=22'
      expect(documentLinkProvider.resolveLink(doc, link))
        .toBe('file:///test/workspace/src/project1/dir2/link?query=1#L1=22')
      expect(documentLinkProvider.relativeLink(doc, link))
        .toBe('dir2/link?query=1#L1=22')
    })

    it('should keep link if has leading slash', ({ expect }) => {
      const link = '/root'
      expect(documentLinkProvider.resolveLink(doc, link)).toBe(link)
      expect(documentLinkProvider.relativeLink(doc, link)).toBe('root')
    })
    it('should keep link if has leading slash and relative after', ({ expect }) => {
      const link = '/../../root'
      expect(documentLinkProvider.resolveLink(doc, link)).toBe(link)
      expect(documentLinkProvider.relativeLink(doc, link)).toBe('../../root')
    })

    it('should keep a link with quary and hash if has leading slash', ({ expect }) => {
      const link = '/root/a/b/c/link?query=1#L1=22'
      expect(documentLinkProvider.resolveLink(doc, link)).toBe(link)
      expect(documentLinkProvider.relativeLink(doc, link)).toBe('root/a/b/c/link?query=1#L1=22')
    })

    it('should resolve an imported link in its declaring project when source paths collide', async ({ expect }) => {
      await using test = await createMultiProjectTestServices({
        owner: {
          'model.c4': `
            specification {
              element component
            }
            model {
              shared = component 'Shared' {
                link ./a.ts
              }
            }
          `,
        },
        consumer: {
          'model.c4': `
            specification {
              element component
            }
            import { shared } from 'owner'
            model {
              app = component 'App'
            }
          `,
        },
      })
      const { errors } = await test.validateAll()
      expect(errors).toHaveLength(0)
      const model = await test.buildModel('consumer')
      const imported = model.imports[ProjectId('owner')]?.find(element => element.id === 'shared')
      expect(imported?.links).toEqual([
        {
          url: './a.ts',
          relative: 'a.ts',
          sourcePath: 'model.c4',
          sourceProjectId: 'owner',
        },
      ])
      const provider = test.services.lsp.DocumentLinkProvider
      const link = imported?.links?.[0]
      expect(provider.resolveLinkBySourcePath(link?.sourceProjectId, link?.sourcePath ?? '', link?.url ?? ''))
        .toBe('file:///test/workspace/src/owner/a.ts')
      expect(provider.resolveLinkBySourcePath(ProjectId('consumer'), 'model.c4', './a.ts'))
        .toBe('file:///test/workspace/src/consumer/a.ts')
    })

    it('should not fall back to another project when the declared project has no matching document', async ({ expect }) => {
      await using test = await createMultiProjectTestServices({
        owner: {
          'moved/model.c4': `
            specification {
              element component
            }
          `,
        },
        consumer: {
          'model.c4': `
            specification {
              element component
            }
            model {
              app = component 'App' {
                link ./a.ts
              }
            }
          `,
        },
      })
      const { errors } = await test.validateAll()
      expect(errors).toHaveLength(0)
      const provider = test.services.lsp.DocumentLinkProvider
      expect(provider.resolveLinkBySourcePath(ProjectId('owner'), 'model.c4', './a.ts')).toBe(null)
      expect(provider.resolveLinkBySourcePath(ProjectId('consumer'), 'model.c4', './a.ts'))
        .toBe('file:///test/workspace/src/consumer/a.ts')
      expect(provider.resolveLinkBySourcePath(undefined, 'model.c4', './a.ts'))
        .toBe('file:///test/workspace/src/consumer/a.ts')
    })
  })
})
