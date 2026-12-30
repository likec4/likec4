import type { Tagged } from 'type-fest'
import type * as scalar from './scalar'

/**
 * Identifier of a doc: its path relative to the project folder, with `/` as the separator.
 */
export type DocId = Tagged<string, 'DocId'>

export function DocId(id: string): DocId {
  return id as DocId
}

interface BaseDocRef {
  /**
   * Custom label, `null` if the link has none
   */
  label: string | null
  /**
   * The whole `[[…]]`, offsets in the text of the doc (see {@link ProjectDocsContent})
   */
  range: { start: number; end: number }
}

export interface DocElementRef extends BaseDocRef {
  kind: 'element'
  target: scalar.Fqn
}

export interface DocViewRef extends BaseDocRef {
  kind: 'view'
  target: scalar.ViewId
}

/**
 * Link from a doc to an element or a view that exists in the model.
 */
export type DocRef = DocElementRef | DocViewRef

/**
 * Markdown file that belongs to the project, without its text.
 */
export interface DocSummary {
  id: DocId
  /**
   * `title` of the front matter, otherwise the first heading, otherwise the file name
   */
  title: string
  /**
   * Links to the model, in order of appearance. Links to what is not in the model are left out.
   */
  refs: DocRef[]
}

/**
 * Docs of the project and what they mention.
 */
export interface ProjectDocs {
  /**
   * Sorted by path
   */
  docs: DocSummary[]
  /**
   * Docs that mention an element or a view, in the order of {@link docs}.
   * Only what is mentioned has a key: check it with `Object.hasOwn`, an element may be named `constructor`.
   */
  mentions: {
    elements: Record<scalar.Fqn, DocId[]>
    views: Record<scalar.ViewId, DocId[]>
  }
}

/**
 * Markdown texts of the docs, without the front matter.
 */
export type ProjectDocsContent = Record<DocId, string>

/**
 * Text of a doc, ready to be shown
 */
export interface RenderedDoc {
  /**
   * Sanitized HTML, see `markdownToHtml`. It does not depend on the model: links to elements and views are anchors
   * with `data-likec4-ref`, to be resolved against the model that is shown.
   * A link to another doc is an anchor with `data-likec4-doc` (its id, as `encodeURIComponent` encodes it) and no `href`.
   */
  html: string
  /**
   * The text starts with the title of the doc. If not, show the title above it
   */
  startsWithTitle: boolean
}
