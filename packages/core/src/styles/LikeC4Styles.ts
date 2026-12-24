import type { LiteralUnion } from 'type-fest'
import type {
  ComputedNodeStyle,
  LikeC4ProjectStylesConfig,
  LikeC4ProjectStylesCustomStylesheets,
  MarkdownOrString,
  NTuple,
} from '../types'
import type { DefaultTagColors } from './assignTagColors'
import type {
  ColorLiteral,
  CustomColor,
  CustomColorDefinitions,
  ElementColorValues,
  ElementShape,
  IconSize,
  LikeC4StyleDefaults,
  LikeC4StylesConfig,
  LikeC4Theme,
  RelationshipColorValues,
  ShapeSize,
  SpacingSize,
  TextSize,
  ThemeColor,
  ThemeColorValues,
} from './types'
import { DefaultTagColorValues, isDefaultTagColor } from '@likec4/style-preset/defaults'
import chroma from 'chroma-js'
import { defu } from 'defu'
import { pick } from 'remeda'
import { ensureSizes, flattenMarkdownOrString } from '../types'
import { DefaultMap, LRUMap, memoizeProp, objectHash } from '../utils'
import { computeColorValues } from './compute-color-values'
import { computeCompoundColorValues } from './compute-compound-colors'
import { styleDefaults } from './defaults'
import { type FittedNodeContent, fitNodeContent } from './fitNodeContent'
import { defaultTheme } from './theme'

const DefaultGroupTag = Symbol.for('defaultGroup')

export const defaultStyle: LikeC4StylesConfig = {
  theme: defaultTheme,
  defaults: styleDefaults,
}

/**
 * Styles of a LikeC4 project
 *
 * Accepts an array of LikeC4ProjectStylesConfig objects as a parameter
 * and constructs a LikeC4Styles merged with the default styles.
 *
 * The class provides methods to get the default element colors, relationship
 * colors, group colors, font size in pixels, padding in pixels, and to compute
 * the ThemeColorValues from a given color.
 */
export class LikeC4Styles {
  public readonly theme: LikeC4Theme
  public readonly defaults: LikeC4StyleDefaults

  private static _T: LikeC4Styles | undefined = undefined
  public static get DEFAULT(): LikeC4Styles {
    return this._T ??= new LikeC4Styles(
      defaultStyle,
      objectHash({
        config: defaultStyle,
        customCss: {},
      }),
    )
  }

  private static readonly instances = new LRUMap<string, WeakRef<LikeC4Styles>>(100)
  public static from(
    stylesConfig: LikeC4ProjectStylesConfig | undefined,
    customColors?: CustomColorDefinitions | undefined,
  ) {
    const { customCss, theme, defaults } = { ...stylesConfig }
    if (!customCss && !theme && !defaults && !customColors) {
      return this.DEFAULT
    }
    const mergedConfig = defu(
      { theme },
      { defaults: { ...defaults } as LikeC4StyleDefaults },
      { theme: { colors: { ...customColors } } } satisfies LikeC4ProjectStylesConfig,
      defaultStyle,
    )
    const fingerprint = objectHash({
      config: mergedConfig,
      customCss: customCss ?? {},
    })
    if (fingerprint === this.DEFAULT.fingerprint) {
      return this.DEFAULT
    }
    const cached = this.instances.get(fingerprint)?.deref()
    if (cached) {
      return cached
    }
    const instance = new LikeC4Styles(
      mergedConfig,
      fingerprint,
      customCss,
    )
    this.instances.set(fingerprint, new WeakRef(instance))
    return instance
  }

  public readonly fingerprint: string

  private constructor(
    protected config: LikeC4StylesConfig,
    fingerprint: string,
    protected customCss?: LikeC4ProjectStylesCustomStylesheets,
  ) {
    this.theme = config.theme
    this.defaults = config.defaults
    this.fingerprint = fingerprint
  }

  /**
   * Content of the project's custom stylesheets
   */
  get customCssContent(): string {
    return this.customCss?.content ?? ''
  }

  /**
   * Default element colors
   */
  get elementColors(): ElementColorValues {
    return this.theme.colors[this.defaults.color].elements
  }

  /**
   * Default relationship colors
   */
  get relationshipColors(): RelationshipColorValues {
    return this.theme.colors[this.defaults.relationship.color].relationships
  }

  /**
   * Default group colors
   */
  get groupColors(): ElementColorValues {
    const color = this.defaults.group?.color
    if (!color) {
      return this.elementColors
    }
    if (!this.isThemeColor(color)) {
      throw new Error(`Default group color not found in theme: ${color}`)
    }
    return memoizeProp(this, DefaultGroupTag, () => ({
      ...this.elementColors,
      ...this.theme.colors[color].elements,
    }))
  }

  isDefaultColor(color: LiteralUnion<ThemeColor, string>): color is ThemeColor {
    return color === this.defaults.color
  }

  /**
   * Get color values
   *
   * @param color - The color to use
   * @default color From the defaults
   */
  colors(color?: LiteralUnion<ThemeColor, string>): ThemeColorValues {
    return this.computeFrom(color ?? this.defaults.color)
  }

  /**
   * Get colors for compound nodes
   *
   * @param baseElementColors - The base element colors to compute from
   */
  colorsForCompounds<Depth extends number = 6>(
    baseElementColors: ElementColorValues,
    depth?: Depth,
  ): NTuple<ElementColorValues, Depth> {
    return computeCompoundColorValues(baseElementColors, depth ?? 6) as NTuple<ElementColorValues, Depth>
  }

  /**
   * Get font size in pixels
   *
   * @param textSize - The text size to use
   * @default textSize From the defaults
   */
  fontSize(textSize?: TextSize): number {
    return this.theme.textSizes[textSize ?? this.defaults.text ?? this.defaults.size]
  }

  /**
   * Get padding in pixels
   *
   * @param paddingSize - The padding size to use
   * @default paddingSize From the defaults
   */
  padding(paddingSize?: SpacingSize): number {
    return this.theme.spacing[paddingSize ?? this.defaults.padding ?? this.defaults.size]
  }

  /**
   * Get icon size in pixels
   *
   * @param iconSize - The icon size to use
   * @default iconSize From the defaults
   */
  iconSize(iconSize?: IconSize): number {
    return this.theme.iconSizes[iconSize ?? this.defaults.size]
  }

  isThemeColor(color: string): color is ThemeColor {
    return color in this.theme.colors
  }

  /**
   * Calculate sizes and values based on the node styles
   *
   * @example
   * ```typescript
   * const { sizes, values } = styles.nodeSizes(node.style)
   *
   * // sizes
   * sizes.size     // enum Size
   * sizes.padding  // enum SpacingSize
   * sizes.textSize // enum TextSize
   * sizes.iconSize // enum ShapeSize
   *
   * // values
   * values.sizes    // { width: number, height: number }
   * values.padding  // number
   * values.textSize // number
   * values.iconSize // number
   * ```
   */
  nodeSizes(nodestyles: ComputedNodeStyle): Readonly<{
    sizes: Readonly<{
      iconSize: IconSize
      size: ShapeSize
      padding: SpacingSize
      textSize: TextSize
    }>
    values: Readonly<{
      sizes: { width: number; height: number }
      padding: number
      textSize: number
      iconSize: number
    }>
  }> {
    const sizes = pick(
      ensureSizes(nodestyles, this.defaults),
      ['size', 'textSize', 'padding', 'iconSize'],
    )
    return {
      sizes,
      values: {
        sizes: this.theme.sizes[sizes.size],
        padding: this.theme.spacing[sizes.padding],
        textSize: this.theme.textSizes[sizes.textSize],
        iconSize: this.theme.iconSizes[sizes.iconSize],
      } as const,
    } as const
  }

  /**
   * Computes title font size and icon size (in pixels) for a node.
   * With `sizing: fixed` the content shrinks to fit the node box,
   * otherwise base values are returned.
   *
   * @param node.width - Node width, defaults to theme width for the node size
   * @param node.height - Node height, defaults to theme height for the node size
   */
  fitNodeContent(node: {
    title: string
    shape: ElementShape
    style: ComputedNodeStyle
    icon?: string | null | undefined
    technology?: string | null | undefined
    description?: MarkdownOrString | null | undefined
    width?: number | undefined
    height?: number | undefined
  }): FittedNodeContent {
    const { sizes, values } = this.nodeSizes(node.style)
    const hasIcon = !!node.icon && node.icon !== 'none'
    if (node.style.sizing !== 'fixed') {
      return {
        textSize: values.textSize,
        iconSize: values.iconSize,
        maxLines: sizes.size === 'xs' || sizes.size === 'sm' ? 2 : 3,
        maxchars: Math.floor(values.sizes.width / (values.textSize * 0.55)),
      }
    }
    return fitNodeContent({
      title: node.title,
      shape: node.shape,
      size: sizes.size,
      width: node.width ?? values.sizes.width,
      height: node.height ?? values.sizes.height,
      padding: values.padding,
      textSize: values.textSize,
      iconSize: values.iconSize,
      hasIcon,
      iconPosition: node.style.iconPosition ?? this.defaults.iconPosition ?? 'left',
      hasTechnology: !!node.technology?.trim(),
      hasDescription: !!(node.description && flattenMarkdownOrString(node.description)?.trim()),
    })
  }

  private computedColors = new DefaultMap((color: ColorLiteral) => computeColorValues(color))
  /**
   * Compute ThemeColorValues from a given color
   * @param color - HEX, RGB, RGBA, etc.
   */
  computeFrom(color: string): ThemeColorValues {
    if (this.isThemeColor(color)) {
      return this.theme.colors[color]
    }
    if (!chroma.valid(color)) {
      throw new Error(`Invalid color value: "${color}" (not a theme color and not a valid CSS color)`)
    }
    return this.computedColors.get(color as ColorLiteral)
  }

  equals(other: LikeC4Styles): boolean {
    if (other === this) {
      return true
    }
    // Check if both objects share the same prototype/constructor
    if (this.constructor !== other.constructor) {
      return false
    }
    return this.fingerprint === other.fingerprint
  }

  /**
   * Get color values for a tag (including default tag colors)
   */
  tagColor(
    tag: typeof DefaultTagColors[number] | ThemeColor | CustomColor | ColorLiteral,
  ): ThemeColorValues['elements'] {
    if (isDefaultTagColor(tag)) {
      return this.computeFrom(DefaultTagColorValues[tag]).elements
    }
    if (this.isThemeColor(tag)) {
      return this.theme.colors[tag].elements
    }
    return this.computeFrom(tag).elements
  }
}
