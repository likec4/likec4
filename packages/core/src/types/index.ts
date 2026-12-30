export type * from './_common'

export type * as aux from './_aux'

export type {
  Any,
  AnyAux,
  AnyComputed,
  AnyLayouted,
  AnyParsed,
  AnySpec,
  Aux,
  AuxComputed,
  AuxLayouted,
  LooseLiteral,
  SpecAux,
  Unknown,
  UnknownComputed,
  UnknownLayouted,
  UnknownParsed,
  UnknownSpec,
} from './_aux'

export type * from '../geometry'
export { BBox, RectBox } from '../geometry'

export * from './const'
export * from './expression'
export * from './expression-model'
export * from './fqnRef'
export * from './global'
export * from './model-data'
export * from './model-deployment'
export * from './model-diff'
export * from './model-dump'
export * from './model-logical'
export * from './model-spec'
export * from './operators'
export * from './project'
export * from './project-docs'
export * from './scalar'
export * from './view'
export * from './view-changes'
export * from './view-common'
export * from './view-computed'
export * from './view-dynamic-flow'
export * from './view-layouted'
export * from './view-manual-layout'
export * from './view-parsed.deployment'
export * from './view-parsed.dynamic'
export * from './view-parsed.element'

export * as scalar from './scalar'

export type * from '../styles/types'

export {
  isRichText,
  RichText,
  type RichTextEmpty,
  type RichTextNonEmpty,
  type RichTextOrEmpty,
} from './RichText'

export type { MarkdownRef, MarkdownRefTitleResolver } from '../utils/markdown'

export type * from './guards'
export {
  hasChildren,
  hasProp,
  isAnyOf,
  isLayoutedStage,
  isNonEmptyArray,
  isOnStage,
  isString,
} from './guards'

export {
  exact,
  preferDescription,
  preferSummary,
} from './helpers'
