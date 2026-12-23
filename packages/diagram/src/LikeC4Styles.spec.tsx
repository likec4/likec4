import { Builder } from '@likec4/core/builder'
import { LikeC4Model } from '@likec4/core/model'
import { MantineProvider } from '@mantine/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LikeC4ModelContextProvider } from './context/LikeC4ModelContext'
import { LikeC4Styles } from './LikeC4Styles'

const data = Builder.specification({ elements: ['system'] }).build()

function renderWithCustomCss(content: string): string {
  const model = LikeC4Model.create({
    ...data,
    project: { ...data.project, styles: { customCss: { paths: ['x.css'], content } } },
  })
  return renderToStaticMarkup(
    <MantineProvider>
      <LikeC4ModelContextProvider value={model}>
        <LikeC4Styles rootSelector="#root" />
      </LikeC4ModelContextProvider>
    </MantineProvider>,
  )
}

describe('LikeC4Styles', () => {
  it('should render the custom CSS of the project', () => {
    const html = renderWithCustomCss('.custom { color: red; }')

    expect(html).toContain('.custom { color: red; }')
  })

  it('should keep the custom CSS in its own style element, so that @import stays valid', () => {
    const html = renderWithCustomCss('@import url(theme.css);')

    expect(html).toMatch(/<style[^>]*data-likec4-custom-css[^>]*>@import url\(theme\.css\);<\/style>/)
  })
})
