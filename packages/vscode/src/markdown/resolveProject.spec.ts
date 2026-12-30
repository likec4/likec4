import type { NonEmptyArray } from '@likec4/core/types'
import type { FetchProjects } from '@likec4/language-server/protocol'
import { ProjectId } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { URI } from 'vscode-uri'
import { type UriLocation, documentDirOf, documentUriOf, fromRpcProjects, resolveProject } from './resolveProject.ts'

function rpcProjects(entries: Array<[id: string, folder: string]>): FetchProjects.Res['projects'] {
  return Object.fromEntries(
    entries.map(([id, folder]) => [
      ProjectId(id),
      { folder, path: folder, config: { name: id }, docs: [`${folder}/model.c4`] as NonEmptyArray<string> },
    ]),
  )
}

describe('documentUriOf / documentDirOf', () => {
  const gitRaw = 'git:/repo/shop/README.md?%7B%22path%22%3A%22%2Frepo%2Fshop%2FREADME.md%22%2C%22ref%22%3A%22HEAD%22%7D'
  const cellUri = URI.parse('vscode-notebook-cell:/c%3A/Repo/shop/nb.ipynb#W0sZmlsZQ%3D%3D')

  it.each<{
    name: string
    input: unknown
    expectedUri: string
    expectedDir: UriLocation
  }>([
    {
      name: 'VS Code-like file Uri object',
      input: { scheme: 'file', authority: '', path: '/workspace/shop/docs/arch.md' },
      expectedUri: 'file:///workspace/shop/docs/arch.md',
      expectedDir: { scheme: 'file', authority: '', path: '/workspace/shop/docs' },
    },
    {
      name: 'vscode-vfs web URI',
      input: { scheme: 'vscode-vfs', authority: 'github', path: '/org/repo/README.md' },
      expectedUri: 'vscode-vfs://github/org/repo/README.md',
      expectedDir: { scheme: 'vscode-vfs', authority: 'github', path: '/org/repo' },
    },
    {
      name: 'fsPath-only mock object',
      input: { fsPath: '/workspace/notes.md' },
      expectedUri: 'file:///workspace/notes.md',
      expectedDir: { scheme: 'file', authority: '', path: '/workspace' },
    },
    {
      name: 'git virtual document URI with query',
      input: URI.parse(gitRaw),
      expectedUri: URI.parse(gitRaw).toString(),
      expectedDir: { scheme: 'git', authority: '', path: '/repo/shop' },
    },
    {
      name: 'vscode-notebook-cell plain object with fragment',
      input: {
        scheme: cellUri.scheme,
        authority: cellUri.authority,
        path: cellUri.path,
        query: cellUri.query,
        fragment: cellUri.fragment,
      },
      expectedUri: cellUri.toString(),
      expectedDir: { scheme: 'vscode-notebook-cell', authority: '', path: '/c:/Repo/shop' },
    },
    {
      name: 'encoded Windows file URI with query and fragment',
      input: 'file:///c%3A/Repo/shop/docs/a.md?rev=1#sec',
      expectedUri: URI.parse('file:///c%3A/Repo/shop/docs/a.md?rev=1#sec').toString(),
      expectedDir: { scheme: 'file', authority: '', path: '/c:/Repo/shop/docs' },
    },
    {
      name: 'single-letter URI scheme with authority and query',
      input: 'x://remote/docs/README.md?ref=main',
      expectedUri: URI.parse('x://remote/docs/README.md?ref=main').toString(),
      expectedDir: { scheme: 'x', authority: 'remote', path: '/docs' },
    },
    {
      name: 'single-letter URI scheme with query and fragment',
      input: 'x://remote/docs/README.md?ref=main#sec',
      expectedUri: URI.parse('x://remote/docs/README.md?ref=main#sec').toString(),
      expectedDir: { scheme: 'x', authority: 'remote', path: '/docs' },
    },
    {
      name: 'uppercase single-letter URI scheme',
      input: 'X://Remote/docs/README.md',
      expectedUri: URI.parse('X://Remote/docs/README.md').toString(),
      expectedDir: { scheme: 'x', authority: 'remote', path: '/docs' },
    },
    {
      name: 'Windows backslash path as file URI',
      input: 'C:\\Repo\\shop\\README.md',
      expectedUri: URI.file('C:\\Repo\\shop\\README.md').toString(),
      expectedDir: { scheme: 'file', authority: '', path: '/c:/Repo/shop' },
    },
    {
      name: 'Windows forward-slash path as file URI',
      input: 'C:/Repo/shop/README.md',
      expectedUri: URI.file('C:/Repo/shop/README.md').toString(),
      expectedDir: { scheme: 'file', authority: '', path: '/c:/Repo/shop' },
    },
  ])('normalizes $name', ({ input, expectedUri, expectedDir }) => {
    expect(documentUriOf(input)).toBe(expectedUri)
    expect(documentDirOf(input)).toEqual(expectedDir)
  })
})

describe('resolveProject', () => {
  const multiProjects = fromRpcProjects(
    rpcProjects([
      ['default', 'file:///ws'],
      ['shop', 'file:///ws/shop'],
      ['shop-sub', 'file:///ws/shop/services/cart'],
      ['billing', 'file:///ws/billing'],
    ]),
  )

  it.each<{
    name: string
    doc: string | UriLocation
    explicit?: string
    expected: { ok: true; project: { id: string } } | { ok: false; message: string }
  }>([
    {
      name: 'deepest nested non-default project',
      doc: 'file:///ws/shop/services/cart/README.md',
      expected: { ok: true, project: { id: 'shop-sub' } },
    },
    {
      name: 'parent non-default project',
      doc: 'file:///ws/shop/docs/overview.md',
      expected: { ok: true, project: { id: 'shop' } },
    },
    {
      name: 'default project fallback inside workspace',
      doc: 'file:///ws/other/notes.md',
      expected: { ok: true, project: { id: 'default' } },
    },
    {
      name: 'explicit project override from another folder',
      doc: 'file:///ws/shop/README.md',
      explicit: 'billing',
      expected: { ok: true, project: { id: 'billing' } },
    },
    {
      name: 'explicit project from untitled document',
      doc: { scheme: 'untitled', authority: '', path: '/Untitled-1' },
      explicit: 'shop',
      expected: { ok: true, project: { id: 'shop' } },
    },
    {
      name: 'unknown explicit project reports not found',
      doc: 'file:///ws/README.md',
      explicit: 'missing',
      expected: { ok: false, message: 'LikeC4 project "missing" not found.' },
    },
  ])('resolves $name', ({ doc, explicit, expected }) => {
    const dir = typeof doc === 'string' ? documentDirOf(doc) : doc
    expect(resolveProject(dir, explicit, multiProjects)).toMatchObject(expected)
  })

  it('uses single-project fallback for root READMEs and untitled docs', () => {
    const single = fromRpcProjects(rpcProjects([['shop', 'file:///ws/packages/shop']]))
    expect(resolveProject(documentDirOf('file:///ws/README.md'), undefined, single)).toMatchObject({
      ok: true,
      project: { id: 'shop' },
    })
    expect(resolveProject({ scheme: 'untitled', authority: '', path: '/Untitled-1' }, undefined, single)).toMatchObject(
      {
        ok: true,
        project: { id: 'shop' },
      },
    )
  })

  it('isolates authorities, sibling directory prefixes, and reports ambiguous/empty workspaces', () => {
    const vfsProjects = fromRpcProjects(
      rpcProjects([['gh', 'vscode-vfs://github/ws'], ['gl', 'vscode-vfs://gitlab/ws']]),
    )
    expect(resolveProject(documentDirOf('vscode-vfs://github/ws/README.md'), undefined, vfsProjects)).toMatchObject({
      ok: true,
      project: { id: 'gh' },
    })
    expect(resolveProject(documentDirOf('vscode-vfs://other/ws/README.md'), undefined, vfsProjects)).toEqual({
      ok: false,
      message: 'Multiple LikeC4 projects exist; specify project=<name> on this likec4-view block.',
    })

    const siblings = fromRpcProjects(rpcProjects([['app', 'file:///ws/app'], ['app-v2', 'file:///ws/app-v2']]))
    expect(resolveProject(documentDirOf('file:///ws/app-v2/README.md'), undefined, siblings)).toMatchObject({
      ok: true,
      project: { id: 'app-v2' },
    })

    expect(resolveProject(documentDirOf('file:///ws/README.md'), undefined, [])).toEqual({
      ok: false,
      message: 'No LikeC4 project found for this Markdown file.',
    })
  })

  it.each([
    ['file:///c:/Repo/shop/docs/a.md', 'shop'],
    ['file:///C:/Repo/README.md', 'default'],
    ['file:///C%3A/Repo/README.md', 'default'],
  ])('normalizes Windows drive casing for %s -> %s', (docUri, expectedId) => {
    const projects = fromRpcProjects(
      rpcProjects([
        ['default', 'file:///c%3A/Repo'],
        ['shop', 'file:///C:/Repo/shop'],
        ['sub', 'file:///c%3A/Repo/sub'],
      ]),
    )
    expect(resolveProject(documentDirOf(docUri), undefined, projects)).toMatchObject({
      ok: true,
      project: { id: expectedId },
    })
  })
})
