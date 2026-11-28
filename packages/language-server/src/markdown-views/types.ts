// Contract of the Markdown dynamic views experiment (`*.c4.md`), see ./SPEC.md
// This module must not import `langium` (directly or transitively).

import type * as c4 from '@likec4/core'

/**
 * Suffix of Markdown dynamic view files
 */
export const MARKDOWN_VIEW_SUFFIX = '.c4.md'

/**
 * Range in the source text, as UTF-16 offsets (`start` inclusive, `end` exclusive).
 * Consumers convert to line/character positions themselves (e.g. `TextDocument.positionAt`).
 */
export interface TextRange {
  start: number
  end: number
}

export type MarkdownViewDiagnosticSeverity = 'error' | 'warning' | 'info'

/**
 * Diagnostic reported for a `*.c4.md` document
 */
export interface MarkdownViewDiagnostic {
  range: TextRange
  severity: MarkdownViewDiagnosticSeverity
  message: string
  /**
   * Stable machine-readable code, e.g. `unclosed-block`, `unknown-key`, `unresolved-ref`
   */
  code?: string
}

/**
 * Where a `[[...]]` ref occurs in the document
 */
export type MarkdownRefContext =
  | 'step-source'
  | 'step-target'
  | 'step-notes'
  | 'step-props'
  | 'view-title'
  | 'view-description'
  | 'prose'

/**
 * Occurrence of `[[fqn]]`, `[[fqn|label]]` or `[[view:id]]`, or of a model reference in YAML
 * (e.g. `navigateTo: other-view`)
 */
export interface MarkdownRefOccurrence {
  /**
   * `element` for `[[fqn]]`, `view` for `[[view:id]]` and `navigateTo`
   */
  kind: 'element' | 'view'
  /**
   * Target as written: FQN or view id
   */
  target: string
  /**
   * Range of the target text only (inside the brackets), used for definition/hover/completion
   */
  range: TextRange
  /**
   * Range of the whole ref including brackets (equals `range` for YAML values)
   */
  fullRange: TextRange
  context: MarkdownRefContext
}

/**
 * Source location of a step, keyed by its `astPath`
 */
export interface MarkdownStepLocation {
  astPath: string
  /**
   * Range of the H2 heading line
   */
  headingRange: TextRange
  /**
   * Range of the whole step section (heading, props, notes)
   */
  range: TextRange
}

/**
 * Dynamic view parsed from a `*.c4.md` document.
 * Structurally matches `ParsedAstDynamicView` (minus `astPath`/`descriptionFile`), steps use FQNs as written
 * (not resolved against the model).
 */
export interface MarkdownDynamicView {
  [c4._type]: 'dynamic'
  id: c4.ViewId
  title: string | null
  description: c4.MarkdownOrString | null
  order?: number
  routing?: c4.EdgeRouting
  tags: c4.NonEmptyArray<c4.Tag> | null
  links: c4.NonEmptyArray<c4.Link> | null
  steps: c4.Step.Any[]
  rules: c4.DynamicViewRule[]
  variant: c4.DynamicViewDisplayVariant | undefined
}

/**
 * Syntax-level result of parsing a `*.c4.md` document (no model needed)
 */
export interface MarkdownViewDocument {
  uri: string
  /**
   * `null` if the document is too broken to produce a view
   */
  view: MarkdownDynamicView | null
  /**
   * Range to report view-level problems on (e.g. id conflicts):
   * the `id:` value in the frontmatter, otherwise the H1, otherwise the first line
   */
  idRange: TextRange
  /**
   * Syntax diagnostics (structure, YAML, unknown keys, malformed headings)
   */
  diagnostics: MarkdownViewDiagnostic[]
  refs: MarkdownRefOccurrence[]
  steps: MarkdownStepLocation[]
}

/**
 * Model lookups needed for semantic validation.
 * Implemented by the language server on top of the computed model / indexes.
 */
export interface MarkdownViewResolver {
  hasElement(fqn: string): boolean
  /**
   * True if `ancestor` is a (strict) ancestor of `descendant`
   */
  isAncestor(ancestor: string, descendant: string): boolean
  hasRelationshipKind(kind: string): boolean
  /**
   * Theme or custom color
   */
  hasColor(color: string): boolean
  /**
   * Returns the type of the view with this id, or null if there is none
   */
  viewType(id: string): 'element' | 'dynamic' | 'deployment' | null
}

/**
 * Parses a `*.c4.md` document. Pure, synchronous, never throws.
 */
export type ParseMarkdownView = (text: string, uri: string) => MarkdownViewDocument

/**
 * Semantic validation of a parsed document against the model.
 * Returns only semantic diagnostics (syntax ones are in `doc.diagnostics`).
 */
export type ValidateMarkdownView = (
  doc: MarkdownViewDocument,
  resolver: MarkdownViewResolver,
) => MarkdownViewDiagnostic[]
