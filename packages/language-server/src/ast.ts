// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025-2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type * as c4 from '@likec4/core'
import type { AstNode, AstNodeDescription, DiagnosticInfo, LangiumDocument, URI } from 'langium'
import type { ConditionalPick, MergeExclusive, Simplify, ValueOf, Writable } from 'type-fest'
import type { LikeC4Grammar } from './generated/ast'
import type { DocumentParser } from './model/model-parser'
import type { IsValidFn } from './validation'
import { MultiMap, nonexhaustive } from '@likec4/core/utils'
import { AstUtils, DocumentState, UriUtils } from 'langium'
import { clamp, filter, isEmptyish, isNullish, isTruthy, map, pipe, reduce } from 'remeda'
import { hasProtocol } from 'ufo'
import { Diagnostic, DiagnosticSeverity } from 'vscode-languageserver-types'
import * as ast from './generated/ast'
import { LikeC4LanguageMetaData } from './generated/module'
import { isNotLikeC4Builtin } from './likec4lib'
import { stringHash } from './utils'

export { ast }

declare module 'langium' {
  export interface LangiumDocument {
    /**
     * The id of the project that owns the document.
     * Defined by `LikeC4DocumentFactory` and read from the projects, do not assign it.
     */
    readonly likec4ProjectId?: c4.ProjectId
  }

  export interface AstNodeDescription {
    likec4ProjectId?: c4.ProjectId
  }
}

const idattr = Symbol.for('idattr')
declare module './generated/ast' {
  export interface Element {
    [idattr]?: c4.Fqn | undefined
  }
  export interface ElementView {
    [idattr]?: c4.ViewId | undefined
  }
  export interface DynamicView {
    [idattr]?: c4.ViewId | undefined
  }
  export interface DeploymentView {
    [idattr]?: c4.ViewId | undefined
  }
  export interface DeploymentNode {
    [idattr]?: c4.Fqn | undefined
  }
  export interface DeployedInstance {
    [idattr]?: c4.Fqn | undefined
  }
}

export type ParsedElementStyle = {
  shape?: c4.ElementShape
  icon?: c4.IconUrl
  iconColor?: c4.Color
  iconSize?: c4.ShapeSize
  iconPosition?: c4.IconPosition
  color?: c4.Color
  border?: c4.BorderStyle
  opacity?: number
  multiple?: boolean
  size?: c4.ShapeSize
  padding?: c4.SpacingSize
  textSize?: c4.TextSize
  sizing?: c4.Sizing
}

export interface ParsedAstSpecification {
  tags: Record<c4.Tag, {
    astPath: string
    color?: c4.TagSpecification['color']
  }>
  elements: Record<c4.ElementKind, WithDescriptionFile & c4.ElementSpecification>
  relationships: Record<c4.RelationshipKind, WithDescriptionFile & c4.RelationshipSpecification>
  colors: Record<
    c4.CustomColor,
    {
      color: c4.ColorLiteral
    }
  >
  deployments: Record<c4.DeploymentKind, WithDescriptionFile & c4.ElementSpecification>
}

/**
 * A file referenced by `descriptionFile`, as the parser resolved it.
 *
 * The content is read when the model is built, and not while documents are parsed, so a parsed
 * entity holds only the reference until then.
 */
export interface DescriptionFileRef {
  /** The value as written in the document */
  readonly value: string
  /**
   * The URI of the file the value resolves to (FULL URI), or `null` when it does not name a file of the project
   * (another scheme, a path outside of it): the validation reports why, and nothing is read for it.
   */
  readonly uri: string | null
}

/** The parsed deployments and relations carry the reference to their file too */
export type WithDescriptionFile = {
  descriptionFile?: DescriptionFileRef
}

export interface ParsedAstElement {
  id: c4.Fqn
  astPath: string
  kind: c4.ElementKind
  title?: string
  summary?: c4.MarkdownOrString
  description?: c4.MarkdownOrString
  descriptionFile?: DescriptionFileRef
  technology?: string
  tags?: c4.NonEmptyArray<c4.Tag>
  links?: c4.NonEmptyArray<c4.Link>
  style: ParsedElementStyle
  metadata?: { [key: string]: string | string[] }
}

export interface ParsedAstExtend {
  id: c4.Fqn
  astPath: string
  tags?: c4.NonEmptyArray<c4.Tag> | null
  links?: c4.NonEmptyArray<c4.Link> | null
  metadata?: { [key: string]: string | string[] }
  summary?: c4.MarkdownOrString
  description?: c4.MarkdownOrString
  technology?: string
}

export interface ParsedAstExtendRelation {
  id: c4.RelationId
  astPath: string
  isBidirectional?: boolean
  tags?: c4.NonEmptyArray<c4.Tag> | null
  links?: c4.NonEmptyArray<c4.Link> | null
  metadata?: { [key: string]: string | string[] }
  description?: c4.MarkdownOrString
  technology?: string
}

export interface ParsedAstRelation {
  id: c4.RelationId
  astPath: string
  source: c4.FqnRef.ModelRef
  target: c4.FqnRef.ModelRef
  isBidirectional?: boolean
  kind?: c4.RelationshipKind
  tags?: c4.NonEmptyArray<c4.Tag>
  title: string
  description?: c4.MarkdownOrString
  descriptionFile?: DescriptionFileRef
  technology?: string
  color?: c4.Color
  line?: c4.RelationshipLineType
  head?: c4.RelationshipArrowType
  tail?: c4.RelationshipArrowType
  links?: c4.NonEmptyArray<c4.Link>
  navigateTo?: c4.ViewId
  metadata?: { [key: string]: string | string[] }
}

// Alias for easier refactoring
export type ParsedAstDeployment = Simplify<MergeExclusive<ParsedAstDeployment.Node, ParsedAstDeployment.Instance>>
export namespace ParsedAstDeployment {
  export type Node = c4.DeploymentNode & WithDescriptionFile
  export type Instance = Omit<c4.DeployedInstance, 'element'> & {
    readonly element: c4.FqnRef.ModelRef
  } & WithDescriptionFile
}
export type ParsedAstDeploymentRelation = c4.DeploymentRelationship & WithDescriptionFile & {
  astPath: string
}

export interface ParsedAstDiffElementRemoval {
  fqn: c4.Fqn
}

export interface ParsedAstDiffRelationRemoval {
  /**
   * Fingerprint of the removed relation, see `relationFingerprint`
   */
  fingerprint: c4.RelationId
}

export interface ParsedAstDiff {
  id: c4.DiffId
  title: string | null
  description: c4.MarkdownOrString | null
  removeElements: ParsedAstDiffElementRemoval[]
  removeRelations: ParsedAstDiffRelationRemoval[]
  elements: ParsedAstElement[]
  relations: ParsedAstRelation[]
  extendElements: ParsedAstExtend[]
  docUri: string
  /**
   * Dynamic views introduced by this diff. They are not part of the model until the diff is applied.
   */
  views: ParsedAstDynamicView[]
}

// Alias for refactoring
export type ParsedAstGlobals = Writable<c4.ModelGlobals>

export interface ParsedAstElementView {
  [c4._type]: 'element'
  id: c4.ViewId
  viewOf?: c4.Fqn
  extends?: c4.ViewId
  astPath: string
  title: string | null
  description: c4.MarkdownOrString | null
  descriptionFile?: DescriptionFileRef
  /**
   * Optional per-view navigation order.
   */
  order?: number
  routing?: c4.EdgeRouting
  tags: c4.NonEmptyArray<c4.Tag> | null
  links: c4.NonEmptyArray<c4.Link> | null
  rules: c4.ElementViewRule[]
}

export interface ParsedAstDynamicView {
  [c4._type]: 'dynamic'
  id: c4.ViewId
  astPath: string
  title: string | null
  description: c4.MarkdownOrString | null
  descriptionFile?: DescriptionFileRef
  /**
   * Optional per-view navigation order.
   */
  order?: number
  routing?: c4.EdgeRouting
  tags: c4.NonEmptyArray<c4.Tag> | null
  links: c4.NonEmptyArray<c4.Link> | null
  steps: c4.Step.Any[]
  rules: Array<c4.DynamicViewRule>
  variant: c4.DynamicViewDisplayVariant | undefined
}

export interface ParsedAstDeploymentView {
  [c4._type]: 'deployment'
  id: c4.ViewId
  astPath: string
  title: string | null
  description: c4.MarkdownOrString | null
  descriptionFile?: DescriptionFileRef
  /**
   * Optional per-view navigation order.
   */
  order?: number
  routing?: c4.EdgeRouting
  tags: c4.NonEmptyArray<c4.Tag> | null
  links: c4.NonEmptyArray<c4.Link> | null
  rules: Array<c4.DeploymentViewRule>
}

export type ParsedAstView = ParsedAstElementView | ParsedAstDynamicView | ParsedAstDeploymentView
export const ViewOps = {
  writeId<T extends ast.LikeC4View>(node: T, id: c4.ViewId): T {
    node[idattr] = id
    return node
  },
  readId(node: ast.LikeC4View): c4.ViewId | undefined {
    return node[idattr]
  },
}

export const ElementOps = {
  writeId(node: ast.Element | ast.DeploymentElement, id: c4.Fqn | null) {
    if (isNullish(id)) {
      node[idattr] = undefined
    } else {
      node[idattr] = id
    }
    return node
  },
  readId(node: ast.Element | ast.DeploymentElement) {
    return node[idattr]
  },
}

export interface AstNodeDescriptionWithFqn extends AstNodeDescription {
  likec4ProjectId: c4.ProjectId
  id: c4.Fqn
}

// export type LikeC4AstNode = ast.LikeC4AstType[keyof ast.LikeC4AstType]
export type LikeC4AstNode = ValueOf<ConditionalPick<ast.LikeC4AstType, AstNode>>
type LikeC4DocumentDiagnostic = Diagnostic & DiagnosticInfo<LikeC4AstNode>

export interface LikeC4DocumentProps {
  c4Specification: ParsedAstSpecification
  c4Elements: ParsedAstElement[]
  c4ExtendElements: ParsedAstExtend[]
  c4ExtendDeployments: ParsedAstExtend[]
  c4ExtendRelations: ParsedAstExtendRelation[]
  c4Relations: ParsedAstRelation[]
  c4Globals: ParsedAstGlobals
  c4Views: ParsedAstView[]
  c4Deployments: ParsedAstDeployment[]
  c4DeploymentRelations: ParsedAstDeploymentRelation[]
  c4Imports: MultiMap<c4.ProjectId, c4.Fqn, Set<c4.Fqn>>
  c4Diffs: ParsedAstDiff[]
  /**
   * The files this document references with `descriptionFile`, as the parser resolved them
   * (set of resolved paths)
   */
  c4DescriptionFiles: Set<string>
  likec4Parser: DocumentParser
}

type LikeC4GrammarDocument = Omit<LangiumDocument<LikeC4Grammar>, 'diagnostics'>

export interface LikeC4LangiumDocument extends LikeC4GrammarDocument, Partial<LikeC4DocumentProps> {
  diagnostics?: Array<LikeC4DocumentDiagnostic>
  readonly likec4ProjectId: c4.ProjectId
  likec4Parser?: DocumentParser
}

export const LikeC4DocumentPropKeys = [
  'c4Specification',
  'c4Elements',
  'c4ExtendElements',
  'c4ExtendDeployments',
  'c4ExtendRelations',
  'c4Relations',
  'c4Globals',
  'c4Views',
  'c4Deployments',
  'c4DeploymentRelations',
  'c4Imports',
  'c4Diffs',
  'c4DescriptionFiles',
  'likec4Parser',
] as const satisfies ReadonlyArray<keyof LikeC4DocumentProps>

/**
 * Fails to compile if some key of {@link LikeC4DocumentProps} is missing in {@link LikeC4DocumentPropKeys}
 * (`UnionToTuple` is not used, as its order depends on the order of the union members in the compiler)
 */
export type LikeC4DocumentPropKeysAreComplete = AssertNever<
  Exclude<keyof LikeC4DocumentProps, (typeof LikeC4DocumentPropKeys)[number]>
>
type AssertNever<T extends never> = T

export function isLikeC4PropKey<T>(key: T): key is T & keyof LikeC4DocumentProps {
  return typeof key === 'string' && LikeC4DocumentPropKeys.includes(key as any)
}

export interface ParsedLikeC4LangiumDocument extends LikeC4GrammarDocument, LikeC4DocumentProps {
  state: DocumentState.IndexedReferences | DocumentState.Linked | DocumentState.Validated
  diagnostics?: Array<LikeC4DocumentDiagnostic>
  readonly likec4ProjectId: c4.ProjectId
  likec4Parser: DocumentParser
}

export interface ValidatedLikeC4LangiumDocument extends ParsedLikeC4LangiumDocument {
  state: DocumentState.Validated
  diagnostics: Array<LikeC4DocumentDiagnostic>
}

export function isLikeC4LangiumDocument(doc: LangiumDocument | undefined): doc is LikeC4LangiumDocument {
  return doc?.textDocument.languageId === LikeC4LanguageMetaData.languageId
}

export function isLikeC4UserDocument(doc: LangiumDocument | undefined): doc is LikeC4LangiumDocument {
  return isLikeC4LangiumDocument(doc) && isNotLikeC4Builtin(doc)
}

export function isParsedLikeC4LangiumDocument(
  doc: LangiumDocument | undefined,
): doc is ParsedLikeC4LangiumDocument {
  return (
    isLikeC4LangiumDocument(doc)
    && doc.state >= DocumentState.Linked
    && !!doc.likec4Parser
    && !!doc.c4Specification
    && !!doc.c4Elements
    && !!doc.c4ExtendElements
    && !!doc.c4ExtendDeployments
    && !!doc.c4ExtendRelations
    && !!doc.c4Relations
    && !!doc.c4Views
    && !!doc.c4Deployments
    && !!doc.c4DeploymentRelations
    && !!doc.c4Imports
    && !!doc.c4Diffs
    && !!doc.c4DescriptionFiles
  )
}

export function isValidatedLikeC4LangiumDocument(
  doc: LangiumDocument | undefined,
): doc is ValidatedLikeC4LangiumDocument {
  if (!isParsedLikeC4LangiumDocument(doc) || doc.state !== DocumentState.Validated) {
    return false
  }
  // just ensure that diagnostics defined
  doc.diagnostics ??= []
  return true
}

export function isErrorDiagnostic(d: Diagnostic): d is LikeC4DocumentDiagnostic {
  return d.severity === DiagnosticSeverity.Error
}

export function hasValidationErrors(
  doc: LangiumDocument | undefined,
): doc is ValidatedLikeC4LangiumDocument & { diagnostics: c4.NonEmptyArray<LikeC4DocumentDiagnostic> } {
  return isValidatedLikeC4LangiumDocument(doc) && doc.diagnostics.some(isErrorDiagnostic)
}

export const NO_ERRORS = '' as const
export function calcValidationHash(doc: LangiumDocument): string {
  return pipe(
    doc.diagnostics ?? [],
    filter(isErrorDiagnostic),
    map(d => `${Diagnostic.getMessageString(d)}|${d.node?.$type ?? ''}`),
    reduce((acc, d, index) => stringHash(`${acc}|${d}|${index}`), NO_ERRORS as string),
  )
}

/**
 * Check if validation state changed by comparing current validation hash with cached one
 * @param doc - Document to check
 * @param container - Container with cached validation hash
 * @returns true if validation state changed, false otherwise
 */
export function isValidationStateChanged(
  doc: LikeC4LangiumDocument,
  container: { validationHash: string },
): boolean {
  const currentHash = calcValidationHash(doc)
  return currentHash !== container.validationHash
}

export function parseMarkdownAsString(node?: ast.MarkdownOrString): string | undefined {
  return node?.markdown || node?.text
}

export function parseAstPercent(value: string): number {
  const opacity = parseFloat(value)
  return isNaN(opacity) ? 100 : clamp(opacity, { min: 0, max: 100 })
}

export function parseAstOpacityProperty({ value }: ast.OpacityProperty): number {
  return parseAstPercent(value)
}

export function parseAstSizeValue({ value }: { value: ast.SizeValue }): 'xs' | 'sm' | 'md' | 'lg' | 'xl' {
  switch (value) {
    case 'xs':
    case 'sm':
    case 'md':
    case 'lg':
    case 'xl':
      return value
    case 'xsmall':
      return 'xs'
    case 'small':
      return 'sm'
    case 'medium':
      return 'md'
    case 'large':
      return 'lg'
    case 'xlarge':
      return 'xl'
    default:
      nonexhaustive(value)
  }
}

export function parseAstIconPositionValue({ value }: { value: ast.IconPositionValue }): c4.IconPosition {
  switch (value) {
    case 'left':
    case 'right':
    case 'top':
    case 'bottom':
      return value
    default:
      nonexhaustive(value)
  }
}

export function parseAstSizingValue({ value }: { value: ast.SizingValue }): c4.Sizing {
  switch (value) {
    case 'auto':
    case 'fixed':
      return value
    default:
      nonexhaustive(value)
  }
}

/**
 * Name of a tag (without the `#` prefix) as used in the model, for a tag reference.
 *
 * The reference resolves either to a `tag` declared in specification, or to another
 * tag reference: the first use of an undeclared tag declares it inline, so the
 * reference text itself carries the name. Falls back to the reference text when
 * the reference is not resolved (yet).
 */
export function tagNameOfTagRef(tagRef: ast.TagRef): c4.Tag | undefined {
  const ref = tagRef.tag.ref
  if (ref && ast.isTag(ref)) {
    return ref.name as c4.Tag
  }
  const text = ref && ast.isTagRef(ref) ? ref.tag.$refText : tagRef.tag.$refText
  return text?.startsWith('#') && text.length > 1 ? text.slice(1) as c4.Tag : undefined
}

function* streamTagsNode(tags: ast.Tags | undefined): Generator<ast.TagRef> {
  if (!tags) {
    return
  }
  const chunks: ast.TagRef[][] = []
  let iter: ast.Tags | undefined = tags
  while (iter) {
    if (iter.values.length > 0) {
      chunks.push(iter.values)
    }
    iter = iter.prev
  }
  for (let i = chunks.length - 1; i >= 0; i--) {
    yield* chunks[i]!
  }
}

/**
 * Semantically traverses the document AST and yields every inline tag reference
 * attached to declarations (specification kinds, model elements/relations,
 * deployment nodes/instances/relations, views, and diff additions), skipping
 * expressions (`where`, `element.tag`, etc.).
 */
export function* streamInlineTags(doc: ast.LikeC4Grammar): Generator<ast.TagRef> {
  for (const spec of doc.specifications) {
    for (const el of spec.elements) {
      yield* streamTagsNode(el.tags)
    }
    for (const dn of spec.deploymentNodes) {
      yield* streamTagsNode(dn.tags)
    }
    for (const rel of spec.relationships) {
      yield* streamTagsNode(rel.tags)
    }
  }

  const modelStack: ast.ModelElement[] = []
  for (const model of doc.models) {
    for (let i = model.elements.length - 1; i >= 0; i--) {
      modelStack.push(model.elements[i]!)
    }
  }
  for (const diff of doc.diffs) {
    for (const add of diff.adds) {
      for (let i = add.elements.length - 1; i >= 0; i--) {
        modelStack.push(add.elements[i]!)
      }
    }
  }
  while (modelStack.length > 0) {
    const el = modelStack.pop()!
    if (ast.isRelation(el)) {
      yield* streamTagsNode(el.tags)
      yield* streamTagsNode(el.body?.tags)
      continue
    }
    if (ast.isExtendRelation(el)) {
      yield* streamTagsNode(el.body?.tags)
      continue
    }
    yield* streamTagsNode(el.body?.tags)
    const children = el.body?.elements
    if (children && children.length > 0) {
      for (let i = children.length - 1; i >= 0; i--) {
        modelStack.push(children[i]!)
      }
    }
  }

  const deploymentStack: (
    | ast.DeploymentNode
    | ast.DeployedInstance
    | ast.DeploymentRelation
    | ast.ExtendDeployment
  )[] = []
  for (const deployment of doc.deployments) {
    for (let i = deployment.elements.length - 1; i >= 0; i--) {
      deploymentStack.push(deployment.elements[i]!)
    }
  }
  while (deploymentStack.length > 0) {
    const el = deploymentStack.pop()!
    if (ast.isDeploymentRelation(el)) {
      yield* streamTagsNode(el.tags)
      yield* streamTagsNode(el.body?.tags)
      continue
    }
    yield* streamTagsNode(el.body?.tags)
    const children = el.body?.elements
    if (children && children.length > 0) {
      for (let i = children.length - 1; i >= 0; i--) {
        deploymentStack.push(children[i]!)
      }
    }
  }

  for (const viewBlock of doc.views) {
    for (const view of viewBlock.views) {
      yield* streamTagsNode(view.body?.tags)
    }
  }
  for (const diff of doc.diffs) {
    for (const viewBlock of diff.viewBlocks) {
      for (const view of viewBlock.views) {
        yield* streamTagsNode(view.body?.tags)
      }
    }
  }
}

export function toRelationshipStyle(props: ast.RelationshipStyleProperty[] | undefined, isValid: IsValidFn) {
  const result = {} as {
    color?: c4.Color
    line?: c4.RelationshipLineType
    head?: c4.RelationshipArrowType
    tail?: c4.RelationshipArrowType
  }
  if (!props || props.length === 0) {
    return result
  }
  for (const prop of props) {
    if (!isValid(prop)) {
      continue
    }
    switch (true) {
      case ast.isColorProperty(prop): {
        const color = toColor(prop)
        if (isTruthy(color)) {
          result.color = color
        }
        break
      }
      case ast.isLineProperty(prop): {
        result.line = prop.value
        break
      }
      case ast.isArrowProperty(prop): {
        switch (prop.key) {
          case 'head': {
            result.head = prop.value
            break
          }
          case 'tail': {
            result.tail = prop.value
            break
          }
          default: {
            nonexhaustive(prop)
          }
        }
        break
      }
      default: {
        nonexhaustive(prop)
      }
    }
  }
  return result
}

export function toColor(
  astNode: ast.ColorProperty | ast.IconColorProperty | ast.SpecificationTag,
): c4.Color | undefined {
  return astNode?.themeColor ?? (astNode?.customColor?.$refText as (c4.CustomColor | undefined))
}

export function toAutoLayout(
  rule: ast.ViewRuleAutoLayout,
): c4.ViewRuleAutoLayout {
  const rankSep = rule.rankSep
  const nodeSep = rule.nodeSep
  const compoundSep = rule.compoundSep

  let direction: c4.ViewRuleAutoLayout['direction']
  switch (rule.direction) {
    case 'TopBottom': {
      direction = 'TB'
      break
    }
    case 'BottomTop': {
      direction = 'BT'
      break
    }
    case 'LeftRight': {
      direction = 'LR'
      break
    }
    case 'RightLeft': {
      direction = 'RL'
      break
    }
    default:
      nonexhaustive(rule.direction)
  }

  return {
    direction,
    ...(nodeSep && { nodeSep }),
    ...(rankSep && { rankSep }),
    ...(compoundSep && { compoundSep }),
  }
}

// export function elementExpressionFromPredicate(predicate: ast.ElementPredicate): ast.ElementExpression {
//   if (ast.isElementExpression(predicate)) {
//     return predicate
//   }
//   if (ast.isElementPredicateWhere(predicate)) {
//     return predicate.subject
//   }
//   if (ast.isElementPredicateWith(predicate)) {
//     return elementExpressionFromPredicate(predicate.subject)
//   }
//   nonexhaustive(predicate)
// }

export function getViewRulePredicateContainer<T extends AstNode>(el: T):
  | ast.ViewRulePredicate
  | ast.DeploymentViewRulePredicate
  | ast.DynamicViewIncludePredicate
  | undefined
{
  return AstUtils.getContainerOfType(
    el,
    (n): n is ast.ViewRulePredicate | ast.DeploymentViewRulePredicate | ast.DynamicViewIncludePredicate => {
      return ast.isViewRulePredicate(n) || ast.isDeploymentViewRulePredicate(n) || ast.isDynamicViewIncludePredicate(n)
    },
  )
}

const _isModel = (astNode: AstNode) => {
  return ast.isModel(astNode) ||
    ast.isModelDiff(astNode) ||
    ast.isElementBody(astNode) ||
    ast.isExtendElementBody(astNode) ||
    ast.isElementView(astNode) ||
    ast.isDynamicViewBody(astNode) ||
    ast.isElementRef(astNode)
}

const _isDeployment = (astNode: AstNode) => {
  return ast.isModelDeployments(astNode) ||
    ast.isDeploymentViewBody(astNode) ||
    ast.isDeploymentNodeBody(astNode) ||
    ast.isExtendDeploymentBody(astNode) ||
    ast.isDeployedInstanceBody(astNode)
}

/**
 * Returns `true` if the node is inside `global { }` or among view-independent rules of `views { }`
 * (e.g. `style` outside of a view), where both model and deployment elements can be referenced.
 *
 * Rules inside a view do not count, they belong to the view.
 */
export function isFqnRefInsideGlobals(astNode: AstNode): boolean {
  let node: AstNode | undefined = astNode
  while (node) {
    if (ast.isModel(node) || ast.isModelDeployments(node) || ast.isLikeC4View(node)) {
      return false
    }
    if (ast.isGlobals(node) || ast.isModelViews(node)) {
      return true
    }
    node = node.$container
  }
  return false
}

/**
 * Returns `true` if the closest enclosing context of the node is model
 * (model, element body, element or dynamic view, `ElementRef`), where only model elements can be referenced.
 */
export function isFqnRefInsideModel(astNode: AstNode): boolean {
  let node: AstNode | undefined = astNode
  while (node) {
    if (_isDeployment(node)) {
      return false
    }
    if (_isModel(node)) {
      return true
    }
    node = node.$container
  }
  return false
}

/**
 * Returns `true` if the closest enclosing context of the node is deployment
 * (deployment model, deployment node or instance body, deployment view).
 */
export function isFqnRefInsideDeployment(astNode: AstNode): boolean {
  let node: AstNode | undefined = astNode
  while (node) {
    if (_isModel(node)) {
      return false
    }
    if (_isDeployment(node)) {
      return true
    }
    node = node.$container
  }
  return false
}

/**
 * Resolves the URI of a description file property relative to the document containing the property.
 * @param astNode The description file property node
 * @param doc The document containing the property (optional, will be resolved from node if not provided)
 * @returns The resolved URI or null if the value is empty or resolution fails
 */
export function resolveDescriptionFile(astNode: ast.DescriptionFileProperty, doc?: LangiumDocument): URI | null {
  if (isEmptyish(astNode.value) || hasProtocol(astNode.value)) {
    return null
  }
  try {
    doc ??= AstUtils.getDocument(astNode)
    // Resolve relative to directory of the document
    return UriUtils.joinPath(doc.uri, '..', astNode.value)
  } catch {
    return null
  }
}
