import type { ProjectId } from '@likec4/core/types'
import type { DocsPluginOptions } from './plugin'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { DocId } from '@likec4/core/types'
import { unsafePartial } from '@likec4/core/utils'
import { join } from 'pathe'
import { describe, it } from 'vitest'
import { parseModuleId } from '../virtuals/_shared'
import { docCode, docLoadersCode, docsIndexCode, parseDocPath } from './modules'

type Docs = ReturnType<DocsPluginOptions['likec4']>['docs']

/** The code is parsed as JS, the way a browser reads it */
function inlined(code: string, atomName: string): unknown {
  const literal = code.match(new RegExp(`export let \\${atomName} = atom\\((.*)\\)\\n`))?.[1]
  return new Function(`return ${literal}`)()
}

const p1 = 'p1' as ProjectId

function docsOf(content: Record<string, string>): Docs {
  const docs = Object.keys(content).map(id => ({ id: DocId(id), title: id, refs: [] }))
  return unsafePartial<Docs>({
    list: async () => ({ docs, mentions: { elements: {}, views: {} } }),
    content: async () => content,
  })
}

const doc = (content: Record<string, string>, id: string, fsPath = '/project') =>
  docCode(docsOf(content), unsafePartial({ id: p1, folder: unsafePartial({ fsPath }) }), DocId(id))

describe('modules of the docs', () => {
  it('inlines the index of the docs', async ({ expect }) => {
    const docs = docsOf({ 'docs/a.md': '' })
    expect(inlined(await docsIndexCode(docs, p1), '$docs')).toEqual(await docs.list())
  })

  it('has a loader for each doc, and no texts', async ({ expect }) => {
    const code = await docLoadersCode(docsOf({ 'docs/a.md': 'Text A', 'docs/ü %?#.md': 'Text B' }), p1)
    expect(code).not.toContain('Text')
    const ids = [...code.matchAll(/import\("([^"]+)"\)/g)].map(m => String(new Function(`return "${m[1]}"`)()))
    expect(ids).toHaveLength(2)
    expect(ids.map(id => parseDocPath(parseModuleId(id)!.projectId!))).toEqual([
      { projectId: 'p1', doc: 'docs/a.md' },
      { projectId: 'p1', doc: 'docs/ü %?#.md' },
    ])
    // nothing that Vite or a browser would change
    expect(ids.every(id => /^likec4:doc\/p1\/[\w$.-]+$/.test(id))).toBe(true)
  })

  it('has the doc as HTML that cannot close the script', async ({ expect }) => {
    const code = await doc({ 'docs/a.md': '`</script>`, ${x} and \u2028 "quotes"' }, 'docs/a.md')
    expect(code).not.toContain('</script>')
    expect(inlined(code, '$doc')).toEqual({
      html: '<p><code>&#x3C;/script></code>, ${x} and \u2028 "quotes"</p>',
      startsWithTitle: false,
    })
  })

  it('imports the images of the doc', async ({ expect, onTestFinished }) => {
    const folder = await mkdtemp(join(tmpdir(), 'likec4-docs-'))
    onTestFinished(() => rm(folder, { recursive: true, force: true }))
    await writeFile(join(folder, 'a.png'), '')
    const code = await doc({ 'a.md': '![](a.png)' }, 'a.md', folder)
    expect(code).toMatch(/^import image0 from ".*a\.png\?url"$/m)
    expect(code).toMatch(/atom\(withDocImages\(\{.*\}, \[image0\]\)\)/)
  })

  it('has null for a doc that is not in the project', async ({ expect }) => {
    expect(inlined(await doc({}, 'docs/a.md'), '$doc')).toBeNull()
  })
})
