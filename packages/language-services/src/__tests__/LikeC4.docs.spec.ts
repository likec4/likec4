import type { ProjectId } from '@likec4/core/types'
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it, vi } from 'vitest'
import { fromWorkspace } from '../node/index'

const model = `
specification {
  element component
}
model {
  component cloud {
    title 'Cloud'
    component api {
      title 'API'
    }
    component constructor
  }
}
views {
  view index {
    title 'Landscape'
    include *
  }
}
`

async function write(root: string, files: Record<string, string | object>) {
  for (const [path, content] of Object.entries(files)) {
    const file = join(root, path)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, typeof content === 'string' ? content : JSON.stringify(content))
  }
}

/** The tests of the package run concurrently: each one has its own folder */
async function open(files: Record<string, string | object>, watch = false) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'likec4-docs-')))
  await write(root, files)
  const likec4 = await fromWorkspace(root, { printErrors: false, watch })
  return {
    root,
    docs: likec4.languageServices.docs,
    async [Symbol.asyncDispose]() {
      await likec4.dispose()
      await rm(root, { recursive: true, force: true })
    },
  }
}

describe('docs of a project', () => {
  const project = 'p1' as ProjectId
  const config = (docs?: object) => ({ name: 'p1', ...(docs && { docs }) })

  it('has no docs unless they are in the config', async ({ expect }) => {
    await using t = await open({
      'likec4.config.json': config(),
      'model.c4': model,
      'docs/a.md': '[[cloud]]',
    })
    expect(await t.docs.list(project)).toEqual({
      docs: [],
      mentions: { elements: {}, views: {} },
    })
    expect(await t.docs.content(project)).toEqual({})
  })

  it('has the files of the docs folder, their links and what they mention', async ({ expect }) => {
    await using t = await open({
      'likec4.config.json': config({}),
      'model.c4': model,
      'docs/overview.md':
        '---\ntitle: Overview\n---\n# Heading\n\n[[cloud.api|the API]] in [[view:index]], [[cloud.api]]',
      'docs/adr/10.md': '# About [[cloud.api]]',
      'docs/adr/2.md': 'No heading, [[cloud.missing]], [[view:missing]], `[[cloud]]`, [[cloud.constructor]]',
      'docs/image.txt': '[[cloud]]',
      'README.md': '[[cloud]]',
    })
    const { docs, mentions } = await t.docs.list(project)
    expect(docs.map(({ id, title }) => [id, title])).toEqual([
      ['docs/adr/2.md', '2'],
      ['docs/adr/10.md', 'About API'],
      ['docs/overview.md', 'Overview'],
    ])
    expect(docs[2]!.refs).toMatchObject([
      { kind: 'element', target: 'cloud.api', label: 'the API' },
      { kind: 'view', target: 'index', label: null },
      { kind: 'element', target: 'cloud.api', label: null },
    ])
    expect(docs[0]!.refs).toMatchObject([{ kind: 'element', target: 'cloud.constructor' }])
    expect(mentions).toEqual({
      elements: {
        'cloud.constructor': ['docs/adr/2.md'],
        'cloud.api': ['docs/adr/10.md', 'docs/overview.md'],
      },
      views: { index: ['docs/overview.md'] },
    })

    const content = await t.docs.content(project)
    expect(Object.keys(content)).toEqual(docs.map(d => d.id))
    const { range } = docs[2]!.refs[0]!
    expect(Object.entries(content)[2]![1].slice(range.start, range.end)).toBe('[[cloud.api|the API]]')
  })

  it('takes the files by the patterns, without the excluded ones and those of nested projects', async ({ expect }) => {
    await using t = await open({
      'likec4.config.json': {
        ...config({ include: ['./README.md', 'adr/*.md', '**/notes/**'] }),
        exclude: ['**/drafts/**'],
      },
      'model.c4': model,
      'README.md': '',
      'OTHER.md': '',
      'docs/a.md': '',
      'adr/1.md': '',
      'adr/deep/2.md': '',
      'x/notes/3.md': '',
      'x/notes/3.txt': '',
      'x/notes/drafts/4.md': '',
      'nested/likec4.config.json': { name: 'p2', docs: { include: ['notes/*.md'] } },
      'nested/model.c4': model,
      'nested/notes/5.md': '[[cloud]]',
    })
    const ids = async (id: string) => (await t.docs.list(id as ProjectId)).docs.map(d => d.id).sort()
    expect(await ids('p1')).toEqual(['README.md', 'adr/1.md', 'x/notes/3.md'])
    expect(await ids('p2')).toEqual(['notes/5.md'])
  })

  it('follows the changes of the files and of the model', { timeout: 20_000 }, async ({ expect }) => {
    await using t = await open({
      'likec4.config.json': config({}),
      'model.c4': model,
      'docs/a.md': '[[cloud.next]]',
      'other.md': '',
    }, true)
    const onUpdate = vi.fn<(id: ProjectId) => void>()
    t.docs.onDocsUpdate(onUpdate)
    expect((await t.docs.list(project)).mentions.elements).toEqual({})
    // chokidar is ready some time after the start
    await new Promise(resolve => setTimeout(resolve, 500))

    await write(t.root, { 'other.md': '[[cloud]]', 'docs/b.md': '# B\n[[cloud]]' })
    await vi.waitFor(() => expect(onUpdate).toHaveBeenCalledWith(project), 5000)
    expect((await t.docs.list(project)).docs.map(d => d.title)).toEqual(['a', 'B'])

    await write(t.root, { 'docs/b.md': '# Changed' })
    await vi.waitFor(async () => {
      expect((await t.docs.list(project)).docs.map(d => d.title)).toEqual(['a', 'Changed'])
    }, 5000)

    await rm(join(t.root, 'docs/b.md'))
    await vi.waitFor(async () => expect((await t.docs.list(project)).docs).toHaveLength(1), 5000)

    await write(t.root, { 'model.c4': model.replace('component api', 'component next') })
    await vi.waitFor(async () => {
      expect((await t.docs.list(project)).mentions.elements).toEqual({ 'cloud.next': ['docs/a.md'] })
    }, 5000)
  })
})
