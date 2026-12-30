import { DocId } from '@likec4/core/types'

const docAnchorRe = /<a data-likec4-doc="([^"]*)"/g

/**
 * Gives the links to other docs (see `RenderedDoc`) their URL, for a new window and to copy.
 * @param hrefOf the URL is put into an attribute here, no need to escape it
 */
export function withDocHrefs(html: string, hrefOf: (doc: DocId) => string): string {
  return html.replace(docAnchorRe, (anchor, encodedId: string) => {
    const href = hrefOf(DocId(decodeURIComponent(encodedId))).replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    return `${anchor} href="${href}"`
  })
}

/**
 * The doc a link in the text leads to, `null` for any other link
 */
export function linkedDoc(link: Element): DocId | null {
  const encodedId = link.getAttribute('data-likec4-doc')
  return encodedId ? DocId(decodeURIComponent(encodedId)) : null
}
