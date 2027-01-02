import type { Element } from 'hast'
import type { State } from 'mdast-util-to-hast'
import type { Pluggable, PluggableList } from 'unified'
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

/**
 * Rehype plugin function, as accepted by `unified.use`.
 * Plugin options are plugin-specific, so they are typed as `any` here.
 */
export type MarkdownHighlightPlugin = (...args: any[]) => unknown

/**
 * Rehype plugin(s) that highlight fenced code blocks.
 * Accepts a plugin, a `[plugin, options]` tuple, or a list of plugins and tuples.
 */
export type MarkdownHighlight =
  | MarkdownHighlightPlugin
  | readonly unknown[]
  | {
    readonly plugins?: readonly unknown[]
    readonly settings?: Record<string, unknown>
  }

/**
 * Options for {@link markdownToHtml}.
 */
export type MarkdownRenderOptions = {
  /**
   * Rehype plugin(s) that highlight fenced code blocks, replacing the default Prism highlighting.
   * Uses the same shape as `unified.use`: a plugin, a `[plugin, options]` tuple, or a list of plugins and tuples.
   * The highlighted HTML is still sanitized afterwards.
   */
  highlight?: MarkdownHighlight | undefined
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

function isPreset(value: unknown): value is { plugins?: readonly unknown[]; settings?: Record<string, unknown> } {
  return isObject(value) && !Array.isArray(value) && ('plugins' in value || 'settings' in value)
}

/**
 * Tells a `[plugin, options]` tuple from a list of plugins.
 * Tuple options are not plugins, presets or tuples, for example `{ ignoreMissing: true }`.
 */
function isPluginTuple(value: readonly unknown[]): boolean {
  return typeof value[0] === 'function' &&
    value.length > 1 &&
    !value.slice(1).every(item => typeof item === 'function' || Array.isArray(item) || isPreset(item))
}

function highlightPlugins(highlight: MarkdownHighlight): PluggableList {
  switch (true) {
    case typeof highlight === 'function':
      return [highlight as Pluggable]
    case Array.isArray(highlight) && isPluginTuple(highlight):
      return [highlight as Pluggable]
    case Array.isArray(highlight):
      return highlight.map(plugin => plugin as Pluggable)
    default:
      return [highlight as Pluggable]
  }
}

function parser(resolve?: MarkdownRefTitleResolver, highlight?: MarkdownHighlight) {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkAlert)
    .use(remarkLikeC4Refs)
  if (resolve) {
    processor.use(remarkResolveLikeC4Refs, resolve)
  }
  processor.use(remarkRehype, {
    allowDangerousHtml: true,
    handlers: {
      likec4Ref: likec4RefToHast,
    },
  })
  if (highlight === undefined) {
    processor.use(rehypePrism, { ignoreMissing: true })
  } else {
    const plugins = highlightPlugins(highlight)
    if (plugins.length > 0) {
      processor.use(plugins)
    }
  }
  return processor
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
    .use(rehypeStringify, {
      allowDangerousHtml: true,
    })
}

/**
 * Converts markdown to sanitized HTML.
 * Refs become anchors, see {@link likec4RefToHast}.
 * @param markdown - The markdown to convert.
 * @param resolve - Optional resolver of ref titles (e.g. from the model), used for the anchor text.
 * @param options - Rendering options, for example custom syntax highlighting.
 */
export function markdownToHtml(
  markdown: string,
  resolve?: MarkdownRefTitleResolver,
  options?: MarkdownRenderOptions,
): string {
  return ('' + parser(resolve, options?.highlight).processSync(markdown)).trim()
}
