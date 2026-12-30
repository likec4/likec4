import type { RenderedDoc } from '@likec4/core/types'

/**
 * Stands in the HTML of a doc for the URL of its image with this index: only Vite knows the URLs
 */
export const docImageUrl = (index: number): string => `likec4-doc-image:${index}`

/** Matches the tag only: in the text of a doc `<` is escaped */
const imageRe = /<img src="likec4-doc-image:(\d+)"/g

/**
 * Puts the URLs of the images into the HTML of a doc.
 * Used by the code of the `likec4:doc/*` modules, which imports the images
 */
export function withDocImages(doc: RenderedDoc, urls: ReadonlyArray<string>): RenderedDoc {
  return {
    ...doc,
    html: doc.html.replace(imageRe, (tag, index: string) => {
      const url = urls[Number(index)]
      return url === undefined ? tag : `<img src="${url.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"`
    }),
  }
}
