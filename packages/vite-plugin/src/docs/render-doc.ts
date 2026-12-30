import type { DocId, RenderedDoc } from '@likec4/core/types'
import { existsSync } from 'node:fs'
import { extractHeading, markdownToHtml } from '@likec4/core/utils'
import { dirname, join } from 'pathe'
import { hasProtocol } from 'ufo'
import { docImageUrl } from './doc-images'

/** The only files a doc takes into the website: a doc is a text, it must not pull in anything else */
const IMAGE = /\.(?:apng|avif|gif|jpe?g|png|svg|webp)$/i

export interface DocToRender {
  id: DocId
  title: string
  md: string
  /** All docs of the project */
  docs: ReadonlySet<DocId>
  /** Folder of the project, absolute, with `/` */
  folder: string
  /** Called with the path of each image of the project that the doc has, also if there is no such file (yet) */
  onImage?: ((file: string) => void) | undefined
}

export interface DocWithImages {
  /** The images have no URLs yet, see `withDocImages` */
  doc: RenderedDoc
  /** Absolute paths */
  images: string[]
}

/**
 * Not a URL with a protocol, not from the root of the site, not a place in the doc itself.
 * `isRelative` of ufo does not fit: it takes `./a.md`, but not `a.md`
 */
const isRelativeUrl = (url: string) => !hasProtocol(url) && !/^[#/\\]/.test(url)

/**
 * Path in the project for a relative link of the doc, `null` if it leaves the project
 */
function pathInProject(from: DocId, url: string): string | null {
  const [path = ''] = url.split(/[?#]/)
  try {
    const joined = join(dirname(from), decodeURIComponent(path))
    return joined === '..' || joined.startsWith('../') || joined.startsWith('/') ? null : joined
  } catch {
    return null
  }
}

/**
 * Whether the text of a doc starts with its title: then the page does not add one
 */
export function startsWithTitle(md: string, title: string): boolean {
  const text = md.trimStart()
  return /^#\s/.test(text) || (/^#{2,6}\s/.test(text) && extractHeading(text) === title)
}

/**
 * Renders a doc with what its relative links lead to:
 * - another doc of the project: a link to it, see `RenderedDoc`;
 * - an image in the project folder: an asset;
 * - anything else: no URL, the website has no such page.
 */
export function renderDoc({ id, title, md, docs, folder, onImage }: DocToRender): DocWithImages {
  const images: string[] = []

  const imageUrl = (url: string): string | null => {
    const path = pathInProject(id, url)
    const file = path && IMAGE.test(path) && !/[?#]/.test(path) ? join(folder, path) : null
    if (!file) {
      return null
    }
    onImage?.(file)
    if (!existsSync(file)) {
      return null
    }
    const index = images.indexOf(file)
    return docImageUrl(index >= 0 ? index : images.push(file) - 1)
  }

  const html = markdownToHtml(md, undefined, {
    resolveUrl: (url, kind) => {
      if (!isRelativeUrl(url)) {
        return url
      }
      if (kind === 'image') {
        return imageUrl(url)
      }
      const doc = pathInProject(id, url) as DocId | null
      return doc && docs.has(doc) ? { doc } : null
    },
  })

  return {
    doc: { html, startsWithTitle: startsWithTitle(md, title) },
    images,
  }
}
