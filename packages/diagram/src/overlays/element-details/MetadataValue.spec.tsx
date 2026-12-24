import { MantineProvider } from '@mantine/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MetadataList } from './MetadataValue'

function render(value: string | string[]) {
  return renderToStaticMarkup(
    <MantineProvider>
      <MetadataList entries={[['docs', value]]} onSearch={() => {}} />
    </MantineProvider>,
  )
}

describe('MetadataList', () => {
  it('renders web addresses as links', () => {
    const html = render(['https://example.com/a?b=1', 'http://localhost:3000'])

    expect(html).toMatch(/<a href="https:\/\/example\.com\/a\?b=1" target="_blank"/)
    expect(html).toMatch(/<a href="http:\/\/localhost:3000" target="_blank"/)
    expect(html).not.toContain('Find elements with docs: http')
  })

  it('renders each web address of a multiline value as a link', () => {
    const html = render('https://example.com/a\n  team-a\n  https://example.com/b')

    expect(html.match(/<a /g)).toHaveLength(2)
    expect(html).toContain('title="Find elements with docs: team-a"')
  })

  it.each([
    'team',
    'javascript:alert(1)',
    'see https://example.com',
    'https://',
    'https://example.com:port/path',
  ])('keeps %s searchable', value => {
    const html = render(value)

    expect(html).not.toContain('<a ')
    expect(html).toContain(`title="Find elements with docs: ${value}"`)
  })
})
