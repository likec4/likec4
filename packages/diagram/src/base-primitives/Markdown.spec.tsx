import { type RichTextOrEmpty, RichText } from '@likec4/core/types'
import { MantineProvider } from '@mantine/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Markdown } from './Markdown'
import { useMarkdownMath } from './markdown-math'

vi.hoisted(() => {
  // With `--no-isolate` another spec may have loaded the component already, without the mock below
  vi.resetModules()
})
vi.mock('./markdown-math', async importOriginal => {
  const original = await importOriginal<typeof import('./markdown-math')>()
  return { ...original, useMarkdownMath: vi.fn<typeof original.useMarkdownMath>(original.useMarkdownMath) }
})

const render = (value: RichTextOrEmpty) =>
  renderToStaticMarkup(
    <MantineProvider>
      <Markdown data-testid="markdown" value={value} hideIfEmpty />
    </MantineProvider>,
  )

describe('Markdown with hideIfEmpty', () => {
  beforeEach(() => {
    vi.mocked(useMarkdownMath).mockClear()
  })

  // React throws if a mounted component calls a different number of hooks after its value changes
  it.each([
    ['empty', RichText.EMPTY, false],
    ['plain text', RichText.from({ txt: 'text' }), true],
    ['markdown', RichText.from({ md: 'text' }), true],
  ])('should call the same hooks when the value is %s', (_, value, visible) => {
    expect(render(value).includes('data-testid="markdown"')).toBe(visible)
    expect(useMarkdownMath).toHaveBeenCalledOnce()
  })
})
