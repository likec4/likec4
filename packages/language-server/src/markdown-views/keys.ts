// Known keys and values of `*.c4.md` documents, see ./SPEC.md

import type * as c4 from '@likec4/core'

export const VIEW_KEYS = ['id', 'variant', 'tags', 'order', 'links', 'routing'] as const

export const STEP_PROPS_KEYS = [
  'title',
  'technology',
  'description',
  'kind',
  'color',
  'line',
  'head',
  'tail',
  'navigateTo',
] as const

/**
 * Keys that open a block
 */
export const OPENER_KEYS = ['par', 'parallel', 'opt', 'loop', 'break', 'alt', 'try'] as const
export type OpenerKey = typeof OPENER_KEYS[number]

/**
 * Branches of `alt`
 */
export const ALT_BRANCH_KEYS = ['when', 'if', 'else'] as const
export type AltBranchKey = typeof ALT_BRANCH_KEYS[number]

/**
 * Sections of `try`
 */
export const TRY_SECTION_KEYS = ['catch', 'finally'] as const
export type TrySectionKey = typeof TRY_SECTION_KEYS[number]

export const STRUCTURAL_KEYS: ReadonlySet<string> = new Set([
  ...OPENER_KEYS,
  ...ALT_BRANCH_KEYS,
  ...TRY_SECTION_KEYS,
  'end',
])

export const VIEW_VARIANTS: readonly c4.DynamicViewDisplayVariant[] = ['diagram', 'sequence']
export const EDGE_ROUTINGS: readonly c4.EdgeRouting[] = ['spline', 'ortho']
export const LINE_TYPES: readonly c4.RelationshipLineType[] = ['solid', 'dashed', 'dotted']
export const ARROW_TYPES: readonly c4.RelationshipArrowType[] = [
  'none',
  'normal',
  'onormal',
  'dot',
  'odot',
  'diamond',
  'odiamond',
  'crow',
  'open',
  'vee',
]

/**
 * Same as view id in the DSL grammar
 */
export const VIEW_ID_RE = /^([a-zA-Z]|_+[a-zA-Z0-9])[-\w]*$/

export function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (values as readonly string[]).includes(value)
}

export function formatKeys(keys: readonly string[]): string {
  return keys.map(k => `"${k}"`).join(', ')
}
