import type { IsNever } from 'type-fest'
import type {
  BorderStyle,
  Color,
  ColorLiteral,
  CustomColor,
  CustomColorDefinitions,
  ElementShape,
  IconPosition,
  RelationshipArrowType,
  RelationshipLineType,
  ShapeSize,
  Sizing,
  SpacingSize,
  TextSize,
  ThemeColor,
} from '../styles/types'
import type * as aux from './_aux'
import type { Any } from './_aux'
import type { Link, NonEmptyArray } from './_common'
import type * as scalar from './scalar'
import type { Icon } from './scalar'

/**
 * Element and deployment kind specification
 */
export interface ElementSpecification {
  tags?: scalar.Tag[]
  title?: string
  // short summary
  summary?: scalar.MarkdownOrString
  // long description
  description?: scalar.MarkdownOrString
  technology?: string
  notation?: string
  links?: NonEmptyArray<Link>
  /**
   * Inherited by the elements of this kind, an element overrides it key by key
   */
  metadata?: Record<string, string | string[]>
  style: Readonly<{
    shape?: ElementShape
    icon?: Icon
    iconColor?: Color
    iconSize?: ShapeSize
    iconPosition?: IconPosition
    color?: Color
    border?: BorderStyle
    opacity?: number
    size?: ShapeSize
    padding?: SpacingSize
    textSize?: TextSize
    sizing?: Sizing
    /**
     * If true, the element is rendered as multiple shapes.
     * @default false
     */
    multiple?: boolean
  }>
}

export interface TagSpecification {
  readonly color: ThemeColor | CustomColor | ColorLiteral
}

/**
 * Checks if tag color is defined in the specification
 * Expects HEX, `rgb(...)` or `rgba(...)` color
 */
export function isTagColorSpecified(spec: string | TagSpecification): spec is { color: ColorLiteral } {
  const color = typeof spec === 'string' ? spec : spec.color
  return color.startsWith('#') || color.startsWith('rgb')
}

export interface RelationshipSpecification {
  tags?: scalar.Tag[]
  title?: string
  // long description
  description?: scalar.MarkdownOrString
  technology?: string
  notation?: string
  links?: NonEmptyArray<Link>
  color?: Color
  line?: RelationshipLineType
  head?: RelationshipArrowType
  tail?: RelationshipArrowType
  /**
   * If true, matching relationships are rendered as separate edges instead of
   * being merged into a single connection.
   * @default false
   */
  multiple?: boolean
}

export type Specification<A> = A extends Any ? {
    readonly tags: {
      readonly [key in aux.Tag<A>]: TagSpecification
    }
    readonly elements: {
      readonly [key in aux.ElementKind<A>]: Partial<ElementSpecification>
    }
    readonly deployments: {
      readonly [key in aux.DeploymentKind<A>]: Partial<ElementSpecification>
    }
    readonly relationships: {
      readonly [key in aux.RelationKind<A>]: Partial<RelationshipSpecification>
    }
    // dprint-ignore
    readonly metadataKeys?: IsNever<aux.MetadataKey<A>> extends true ? never : aux.MetadataKey<A>[]
    readonly customColors?: CustomColorDefinitions
  } :
  never
