import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { DocId } from '@likec4/core/types'
import { join } from 'pathe'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { renderDoc, startsWithTitle } from './render-doc'

describe('renderDoc', () => {
  let root: string
  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'likec4-docs-render-'))
    await mkdir(join(root, 'project/docs/img'), { recursive: true })
    for (const file of ['project/docs/img/a b.png', 'project/logo.svg', 'project/.env', 'outside.png']) {
      await writeFile(join(root, file), '')
    }
  })
  afterAll(() => rm(root, { recursive: true, force: true }))

  const render = (md: string) =>
    renderDoc({
      id: DocId('docs/a.md'),
      title: 'A',
      md,
      docs: new Set(['docs/a.md', 'docs/adr/1 & 2.md', 'README.md'].map(DocId)),
      folder: join(root, 'project'),
    })
  const html = (md: string) => render(md).doc.html

  it('links to other docs of the project', () => {
    expect(html('[x](./adr/1%20&%202.md#part) [y](../README.md)')).toBe(
      '<p><a data-likec4-doc="docs%2Fadr%2F1%20%26%202.md">x</a> <a data-likec4-doc="README.md">y</a></p>',
    )
  })

  it('links to a doc without `./`', () => {
    expect(html('[x](adr/1%20&%202.md)')).toBe('<p><a data-likec4-doc="docs%2Fadr%2F1%20%26%202.md">x</a></p>')
  })

  it('drops the links that lead nowhere in a website, and keeps the others', () => {
    expect(html('[a](missing.md) [b](../src/main.ts) [c](../../x.md)')).toBe(
      '<p><span>a</span> <span>b</span> <span>c</span></p>',
    )
    const kept =
      '<p><a href="https://likec4.dev">a</a> <a href="mailto:a@b.c">b</a> <a href="/x">c</a> <a href="#d">d</a></p>'
    expect(html('[a](https://likec4.dev) [b](mailto:a@b.c) [c](/x) [d](#d)')).toBe(kept)
  })

  it('takes the images of the project, each once', () => {
    const { images } = render('![](img/a%20b.png) ![](../logo.svg) ![](./img/a%20b.png)')
    expect(images).toEqual([join(root, 'project/docs/img/a b.png'), join(root, 'project/logo.svg')])
    expect(html('![one](img/a%20b.png) ![two](../logo.svg)')).toBe(
      '<p><img src="likec4-doc-image:0" alt="one"> <img src="likec4-doc-image:1" alt="two"></p>',
    )
  })

  it('takes no other files: not an image, outside of the project, missing', () => {
    expect(render('![](../.env) ![](../../outside.png) ![](img/none.png)').images).toEqual([])
    expect(html('![x](https://likec4.dev/a.png)')).toContain('src="https://likec4.dev/a.png"')
  })

  it('tells of the images without a file too', () => {
    const files: string[] = []
    renderDoc({
      id: DocId('docs/a.md'),
      title: 'A',
      md: '![](img/none.png) ![](../logo.svg) ![](../../outside.png)',
      docs: new Set(),
      folder: join(root, 'project'),
      onImage: file => files.push(file),
    })
    expect(files).toEqual([join(root, 'project/docs/img/none.png'), join(root, 'project/logo.svg')])
  })

  it('leaves the links to the model for the app to resolve', () => {
    expect(html('[[cloud.api]]')).toBe(
      '<p><a data-likec4-ref="cloud.api" data-likec4-ref-kind="element">cloud.api</a></p>',
    )
  })

  it('does not take text for a placeholder', () => {
    expect(render('`src="likec4-doc-image:7"` <img src="likec4-doc-image:0">').images).toEqual([])
  })
})

describe('startsWithTitle', () => {
  it.each([
    ['# Title\n\ntext', true],
    ['\n\n# Another title', true],
    ['## Title\n\ntext', true],
    ['## First section\n\ntext', false],
    ['text\n\n# Title', false],
    ['#tag is no heading', false],
    ['', false],
  ])('%j: %s', (md, expected) => {
    expect(startsWithTitle(md, 'Title')).toBe(expected)
  })
})
