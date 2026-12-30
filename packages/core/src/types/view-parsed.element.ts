import type { RelationshipArrowType, RelationshipLineType } from '../styles/types'
import type * as aux from './_aux'
import type { AnyAux } from './_aux'
import type { ExclusiveUnion, NonEmptyArray } from './_common'
import type { _type } from './const'
import type { ModelExpression, ModelFqnExpr } from './expression-model'
import type { KindEqual, OrOperator, TagEqual } from './operators'
import type { BorderStyle, Color, ShapeSize, SpacingSize, TextSize } from './styles'
import type {
  AnyExcludePredicate,
  AnyIncludePredicate,
  AnyViewRuleStyle,
  BaseParsedViewProperties,
  ViewRuleAutoLayout,
  ViewRuleGlobalPredicateRef,
  ViewRuleGlobalStyle,
  ViewRuleRank,
} from './view-common'
import type { DeploymentViewRule, DeploymentViewRuleGroup } from './view-parsed.deployment'

/**
 * Predicates scoped to logical model
 */
export interface ElementViewIncludePredicate<A extends AnyAux = AnyAux> extends AnyIncludePredicate<ModelExpression<A>>
{}
export interface ElementViewExcludePredicate<A extends AnyAux = AnyAux> extends AnyExcludePredicate<ModelExpression<A>>
{}

export type ElementViewPredicate<A extends AnyAux = AnyAux> =
  | ElementViewIncludePredicate<A>
  | ElementViewExcludePredicate<A>

export interface ElementViewRuleGroup<A extends AnyAux = AnyAux> {
  groupRules: Array<ElementViewPredicate<A> | ViewRuleGlobalPredicateRef | ElementViewRuleGroup<A>>
  title: string | null
  color?: Color
  border?: BorderStyle
  // 0-100
  opacity?: number
  /**
   * If true, each matching element in the group is rendered as multiple shapes.
   * @default false
   */
  multiple?: boolean
  size?: ShapeSize
  padding?: SpacingSize
  textSize?: TextSize
}

export function isViewRuleGroup<A extends AnyAux>(rule: DeploymentViewRule<A>): rule is DeploymentViewRuleGroup<A>
export function isViewRuleGroup<A extends AnyAux>(rule: ElementViewRule<A>): rule is ElementViewRuleGroup<A>
export function isViewRuleGroup(rule: object): boolean {
  return 'title' in rule && 'groupRules' in rule && Array.isArray(rule.groupRules)
}

export interface ElementViewRuleStyle<A extends AnyAux = AnyAux> extends AnyViewRuleStyle<ModelFqnExpr<A>> {}

/**
 * Condition of a relationship style: a tag or kind comparison, or any of several.
 * Relationship styles match on tags and kind only, so other `where` operators are not accepted.
 */
export type RelationshipStyleCondition<A extends AnyAux = AnyAux> =
  | TagEqual<A>
  | KindEqual<A>
  | Omit<OrOperator<A>, 'or'> & { or: NonEmptyArray<TagEqual<A> | KindEqual<A>> }

/**
 * Styles the relationships already in the view that satisfy `where`,
 * e.g. `style relationship.tag = #optional { line dotted }`. It does not include anything.
 */
export interface ElementViewRuleRelationshipStyle<A extends AnyAux = AnyAux> {
  relationshipStyle: {
    where: RelationshipStyleCondition<A>
    color?: Color
    line?: RelationshipLineType
    head?: RelationshipArrowType
    tail?: RelationshipArrowType
  }
}
export function isViewRuleRelationshipStyle<A extends AnyAux>(
  rule: ElementViewRule<A>,
): rule is ElementViewRuleRelationshipStyle<A> {
  return 'relationshipStyle' in rule
}

export interface ElementViewRuleRank<A extends AnyAux = AnyAux> extends ViewRuleRank<ModelFqnExpr<A>> {}
export function isViewRuleRank<A extends AnyAux>(rule: ElementViewRule<A>): rule is ElementViewRuleRank<A> {
  return 'rank' in rule && Array.isArray((rule as ElementViewRuleRank<A>).targets)
}

export type ElementViewRule<A extends AnyAux = AnyAux> = ExclusiveUnion<{
  IncludePredicate: ElementViewIncludePredicate<A>
  ExcludePredicate: ElementViewExcludePredicate<A>
  Group: ElementViewRuleGroup<A>
  Style: ElementViewRuleStyle<A>
  RelationshipStyle: ElementViewRuleRelationshipStyle<A>
  GlobalStyle: ViewRuleGlobalStyle
  GlobalPredicateRef: ViewRuleGlobalPredicateRef
  AutoLayout: ViewRuleAutoLayout
  Rank: ElementViewRuleRank<A>
}>

export interface ParsedElementView<A extends AnyAux = AnyAux> extends BaseParsedViewProperties<A> {
  [_type]: 'element'
  readonly rules: ElementViewRule<A>[]
  readonly viewOf?: aux.StrictFqn<A>
  readonly extends?: aux.StrictViewId<A>
}
