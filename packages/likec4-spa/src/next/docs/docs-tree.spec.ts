import { type DocSummary, DocId } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { type DocsFolder, docsTree } from './docs-tree'

const docs = (...paths: string[]): DocSummary[] => paths.map(p => ({ id: DocId(p), title: p, refs: [] }))

/** `folder/` with what is in it, then its docs */
const outline = (folder: DocsFolder): unknown[] => [
  ...folder.folders.map(f => [`${f.name}/`, ...outline(f)]),
  ...folder.docs.map(d => d.id),
]

describe('docsTree', () => {
  it('starts at the folder all docs are in', () => {
    expect(outline(docsTree(docs('docs/a.md', 'docs/adr/1.md', 'docs/adr/2.md')))).toEqual([
      ['adr/', 'docs/adr/1.md', 'docs/adr/2.md'],
      'docs/a.md',
    ])
  })

  it('shows the folders of docs from different places', () => {
    expect(outline(docsTree(docs('README.md', 'docs/a.md')))).toEqual([['docs/', 'docs/a.md'], 'README.md'])
  })

  it('joins folders that hold only a folder', () => {
    const tree = docsTree(docs('docs/a.md', 'docs/x/y/z/1.md', 'docs/x/y/z/w/2.md'))
    expect(outline(tree)).toEqual([
      ['x/y/z/', ['w/', 'docs/x/y/z/w/2.md'], 'docs/x/y/z/1.md'],
      'docs/a.md',
    ])
    expect(tree.folders[0]?.path).toBe('docs/x/y/z')
  })

  it('is empty without docs', () => {
    expect(outline(docsTree([]))).toEqual([])
  })
})
