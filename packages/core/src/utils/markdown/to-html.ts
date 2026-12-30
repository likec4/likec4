import type { Element, Nodes as HastNodes } from 'hast'
import type { State } from 'mdast-util-to-hast'
import type { MarkdownRefTitleResolver } from './types'
import defu from 'defu'
import rehypePrism from 'rehype-prism-plus/common'
import rehypeSanitize, { type Options as SanitizeSchema, defaultSchema } from 'rehype-sanitize'
import rehypeStringify from 'rehype-stringify'
import remarkGfm from 'remark-gfm'
import { remarkAlert } from 'remark-github-blockquote-alert'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { type LikeC4RefNode, remarkLikeC4Refs } from './refs'
import { remarkResolveLikeC4Refs } from './resolve-refs'

/**
 * Renders a ref as `<a data-likec4-ref="<target>" data-likec4-ref-kind="<kind>">label or target</a>`.
 * If the ref has a namespace (`view:`, or an unknown one), it is in the `data-likec4-ref-namespace` attribute.
 * If the ref has a label, the anchor also has an empty `data-likec4-ref-label` attribute,
 * so that consumers keep the label instead of replacing it with the title.
 * The anchor text is the label, otherwise the title from the resolver (if given), otherwise the target.
 * Resolving the target (title, click) in the UI is up to the consumer, who has the model.
 */
function likec4RefToHast(state: State, node: LikeC4RefNode): Element {
  const result: Element = {
    type: 'element',
    tagName: 'a',
    properties: {
      dataLikec4Ref: node.ref.target,
      dataLikec4RefKind: node.ref.kind,
      ...(node.ref.namespace !== null && { dataLikec4RefNamespace: node.ref.namespace }),
      ...(node.ref.label !== null && { dataLikec4RefLabel: true }),
    },
    children: [{ type: 'text', value: node.value }],
  }
  state.patch(node, result)
  return state.applyData(node, result)
}

/**
 * Allowed attributes of the ref anchor, see {@link likec4RefToHast}
 */
const likec4RefAttributes: NonNullable<SanitizeSchema['attributes']>[string] = [
  'dataLikec4Ref',
  ['dataLikec4RefKind', 'element', 'view', 'unknown'],
  'dataLikec4RefNamespace',
  'dataLikec4RefLabel',
]

export interface MarkdownToHtmlOptions {
  /**
   * Resolves `href` of links and `src` of images.
   * Return another URL, `null` if there is none (a link becomes plain text, an image shows its `alt`), or `{ doc }` for a link to a doc of the project:
   * the anchor has `data-likec4-doc` then, and no `href`.
   *
   * Called after the HTML is sanitized: what it returns is trusted. Not called for refs (`[[fqn]]`).
   */
  resolveUrl?: (url: string, kind: 'link' | 'image') => string | null | { doc: string }
}

/**
 * Rehype plugin for {@link MarkdownToHtmlOptions.resolveUrl}
 */
function rehypeResolveUrls(resolveUrl: NonNullable<MarkdownToHtmlOptions['resolveUrl']>) {
  const visit = (node: HastNodes): void => {
    if (node.type === 'element' && (node.tagName === 'a' || node.tagName === 'img')) {
      const isImage = node.tagName === 'img'
      const attribute = isImage ? 'src' : 'href'
      const { [attribute]: url, ...properties } = node.properties
      if (typeof url === 'string') {
        const resolved = resolveUrl(url, isImage ? 'image' : 'link')
        switch (true) {
          case resolved === null:
            node.properties = properties
            if (!isImage) {
              // must not look like a link
              node.tagName = 'span'
            }
            break
          case typeof resolved === 'string':
            node.properties[attribute] = resolved
            break
          default:
            node.properties = { dataLikec4Doc: encodeURIComponent(resolved.doc), ...properties }
        }
      }
    }
    if ('children' in node) {
      node.children.forEach(visit)
    }
  }
  return visit
}

function parser(resolve?: MarkdownRefTitleResolver, { resolveUrl }: MarkdownToHtmlOptions = {}) {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkAlert)
    .use(remarkLikeC4Refs)
  if (resolve) {
    processor.use(remarkResolveLikeC4Refs, resolve)
  }
  const sanitized = processor
    .use(remarkRehype, {
      allowDangerousHtml: true,
      handlers: {
        likec4Ref: likec4RefToHast,
      },
    })
    .use(rehypePrism, { ignoreMissing: true })
    .use(
      rehypeSanitize,
      defu(
        {
          attributes: {
            '*': [
              'className',
            ],
            'a': likec4RefAttributes,
            'svg': [
              'width',
              'height',
              'viewBox',
              'fill',
              'ariaHidden',
            ],
            'path': ['d', 'fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin'],
          },
          tagNames: [
            'svg',
            'g',
            'path',
            'div',
          ],
          protocols: {
            src: ['data'],
          },
        },
        defaultSchema,
      ),
    )
  if (resolveUrl) {
    sanitized.use(rehypeResolveUrls, resolveUrl)
  }
  return sanitized
    .use(rehypeStringify, {
      allowDangerousHtml: true,
    })
}

/**
 * Converts markdown to sanitized HTML.
 * Refs become anchors, see {@link likec4RefToHast}.
 * @param markdown - The markdown to convert.
 * @param resolve - Optional resolver of ref titles (e.g. from the model), used for the anchor text.
 */
export function markdownToHtml(
  markdown: string,
  resolve?: MarkdownRefTitleResolver,
  options?: MarkdownToHtmlOptions,
): string {
  return ('' + parser(resolve, options).processSync(markdown)).trim()
}
