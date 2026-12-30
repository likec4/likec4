import type { Simplify } from 'type-fest'
import type {
  BorderStyle,
  Color,
  ElementShape,
  IconPosition,
  IconSize,
  RelationshipArrowType,
  RelationshipLineType,
  ShapeSize,
  Sizing,
  SpacingSize,
  TextSize,
} from '../styles/types'
import type * as aux from './_aux'
import type { AnyAux } from './_aux'
import type { FqnRef } from './fqnRef'
import type * as scalar from './scalar'
import { defaultStyle } from '../styles/LikeC4Styles'

export interface ElementStyle {
  readonly icon?: scalar.Icon
  readonly iconColor?: Color
  readonly iconSize?: IconSize
  readonly iconPosition?: IconPosition
  readonly shape?: ElementShape
  readonly color?: Color
  readonly border?: BorderStyle
  /**
   * In percentage 0-100, 0 is fully transparent
   *
   * @default 100
   */
  readonly opacity?: number
  /**
   * If true, the element is rendered as multiple shapes
   * @default false
   */
  readonly multiple?: boolean

  /**
   * Shape size
   *
   * @default 'md'
   */
  readonly size?: ShapeSize

  readonly padding?: SpacingSize

  readonly textSize?: TextSize

  /**
   * `fixed` - node is exactly the theme size, content shrinks to fit
   *
   * @default 'auto'
   */
  readonly sizing?: Sizing
}

type PartialSizes = Pick<ElementStyle, 'size' | 'padding' | 'textSize' | 'iconSize'>
type WithSizes<S extends PartialSizes> = Simplify<S & Required<Pick<S, keyof PartialSizes>>>

/**
 * Ensures that the sizes are set to default values if they are not set
 * Order of precedence for text size and padding:
 * - the value from style (if set)
 * - default value (if set), even if style sets size
 * - size (from style, or default size)
 *
 * Icon size falls back to size.
 */
export function ensureSizes<S extends PartialSizes>(
  style: S,
  defaults = defaultStyle.defaults,
): WithSizes<S> {
  let { size, textSize, padding, iconSize } = style

  size ??= defaults.size

  // Default text size and padding win over the size from style
  textSize ??= defaults.text ?? size
  padding ??= defaults.padding ?? size
  iconSize ??= size

  return {
    ...style,
    size,
    padding,
    textSize,
    iconSize,
  }
}

// dprint-ignore
export interface Element<A extends AnyAux = AnyAux>
  extends
    aux.WithDescriptionAndTech,
    aux.WithOptionalTags<A>,
    aux.WithOptionalLinks,
    aux.WithMetadata<A>,
    aux.WithNotation
{
  readonly id: aux.StrictFqn<A>
  readonly kind: aux.ElementKind<A>
  readonly title: string
  readonly style: ElementStyle
}

// export const DefaultLineStyle: RelationshipLineType = 'dashed'
// export const DefaultArrowType: RelationshipArrowType = 'normal'
// export const DefaultRelationshipColor: ThemeColor = 'gray'

// dprint-ignore
export interface AbstractRelationship<A extends AnyAux>
  extends
    aux.WithDescriptionAndTech,
    aux.WithOptionalTags<A>,
    aux.WithOptionalLinks,
    aux.WithMetadata<A>
{
  readonly id: scalar.RelationId
  readonly title?: string | null
  readonly kind?: aux.RelationKind<A>
  readonly color?: Color
  readonly line?: RelationshipLineType
  readonly head?: RelationshipArrowType
  readonly tail?: RelationshipArrowType
  // Link to dynamic view
  readonly navigateTo?: aux.StrictViewId<A>
}

/**
 * Relationship between two model elements
 */
export interface Relationship<A extends AnyAux = AnyAux> extends AbstractRelationship<A> {
  readonly source: FqnRef.ModelRef<A>
  readonly target: FqnRef.ModelRef<A>
  readonly isBidirectional?: boolean
}

/**
 * Backward compatibility alias
 * @deprecated Use {@link Relationship} instead
 */
export type ModelRelation<A extends AnyAux = AnyAux> = Relationship<A>
