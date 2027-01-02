import { Builder } from '@likec4/core/builder'
import { RichText } from '@likec4/core/types'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createCustomization } from '../customization/createCustomization'
import { Markdown } from './Markdown'

describe('Markdown customization', () => {
  it('renders markdown with the built-in renderer by default', () => {
    const html = renderToStaticMarkup(<Markdown value={RichText.from({ md: '**Hello**' })} />)
    expect(html).toContain('<strong>Hello</strong>')
  })

  it('uses markdownToHtml from the customization provider', () => {
    const Customization = createCustomization({
      markdownToHtml: (markdown, { render }) => `<section data-custom>${render(markdown)}</section>`,
    })
    const html = renderToStaticMarkup(
      <Customization>
        <Markdown value={RichText.from({ md: '**Hello**' })} />
      </Customization>,
    )
    expect(html).toContain('<section data-custom><p><strong>Hello</strong></p></section>')
  })

  it('passes the model ref resolver to render', () => {
    const model = Builder.specification({ elements: ['system'] })
      .model((m, _) => _(m.system('cloud', { title: 'Cloud' })))
      .toLikeC4Model()
    const description = RichText.from({ md: 'See [[cloud]]' }, model.resolveMarkdownRef)
    const Customization = createCustomization({
      markdownToHtml: (markdown, { render }) => render(markdown),
    })
    const html = renderToStaticMarkup(
      <Customization>
        <Markdown value={description} />
      </Customization>,
    )
    expect(html).toContain('data-likec4-ref="cloud"')
    expect(html).toContain('>Cloud</a>')
  })

  it('does not reuse the cached html when markdownToHtml changes', () => {
    const value = RichText.from({ md: '**Hello**' })
    const First = createCustomization({ markdownToHtml: () => '<p>first</p>' })
    const Second = createCustomization({ markdownToHtml: () => '<p>second</p>' })
    expect(renderToStaticMarkup(
      <First>
        <Markdown value={value} />
      </First>,
    )).toContain('<p>first</p>')
    expect(renderToStaticMarkup(
      <Second>
        <Markdown value={value} />
      </Second>,
    )).toContain('<p>second</p>')
  })
})
