export {
  DefaultMap,
  DefaultWeakMap,
  LinkedList,
  LRUMap,
  LRUMapWithDelete,
  MultiMap,
  Queue,
  Stack,
} from './mnemonist'

export { invariant, nonexhaustive, nonNullable } from './invariant'

export { commonHead } from './common-head'

export {
  compareNatural,
  compareNaturalHierarchically,
  sortNatural,
} from './compare-natural'
export { collapseUnchanged, diffLines, type LineChange } from './diff-lines'

export {
  ancestorsFqn,
  commonAncestor,
  compareByFqnHierarchically,
  compareFqnHierarchically,
  hierarchyDistance,
  hierarchyLevel,
  isAncestor,
  isDescendantOf,
  isSameHierarchy,
  nameFromFqn,
  parentFqn,
  sortByFqnHierarchically,
  sortNaturalByFqn,
  sortParentsFirst,
} from './fqn'

export { getOrCreate } from './getOrCreate'

// Re-export for backwards compatibility
export {
  hasChildren,
  hasProp,
  isAnyOf,
  isNonEmptyArray,
  isString,
} from '../types/guards'

export {
  ifilter,
  ifind,
  ifirst,
  iflat,
  iflatMap,
  ihead,
  imap,
  ireduce,
  isIterable,
  isome,
  iunique,
  toArray,
  toSet,
} from './iterable'
export { memoizeProp } from './memoize-prop'
export { delay, onNextTick, promiseNextTick } from './promises'

export { compareRelations } from './relations'

export {
  difference,
  equals as equalsSet,
  intersection,
  symmetricDifference,
  union,
} from './set'

export { objectHash } from './object-hash'
export { stringHash } from './string-hash'

export {
  escapeInlineMarkdown,
  extractRefs,
  type MarkdownHighlight,
  type MarkdownHighlightPlugin,
  type MarkdownRef,
  markdownRefText,
  type MarkdownRefTitleResolver,
  type MarkdownRenderOptions,
  markdownToHtml,
  markdownToText,
  resolveMarkdownRefs,
  type ResolveMarkdownRefsOptions,
} from './markdown'

export {
  byId,
  findById,
  hasId,
  hasTag,
  someTagIncludes,
} from './helpers'

export { unsafePartial } from './unsafe'
