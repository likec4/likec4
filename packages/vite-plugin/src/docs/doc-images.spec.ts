import { describe, expect, it } from 'vitest'
import { withDocImages } from './doc-images'

describe('withDocImages', () => {
  const html = (html: string, urls: string[]) => withDocImages({ html, startsWithTitle: true }, urls)

  it('puts the URLs into the images, escaped', () => {
    expect(
      html('<p><img src="likec4-doc-image:1" alt="b"> <img src="likec4-doc-image:0"></p>', ['/a$&.png', '/b"&.png']),
    )
      .toEqual({
        html: '<p><img src="/b&quot;&amp;.png" alt="b"> <img src="/a$&amp;.png"></p>',
        startsWithTitle: true,
      })
  })

  it('leaves the text and other images', () => {
    const same = '<p>&#x3C;img src="likec4-doc-image:0"> <img src="https://likec4.dev/a.png"></p>'
    expect(html(same, ['/a.png']).html).toBe(same)
  })
})
