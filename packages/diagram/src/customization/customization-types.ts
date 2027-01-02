import type { MarkdownRenderOptions } from '@likec4/core/utils'
import type { FC } from 'react'
import type { JSX } from 'react/jsx-runtime'
import type { ElementShape } from '../base-primitives/element/ElementShape'
import type { Logo, LogoIcon } from '../components/Logo'
import type { LikeC4Diagram } from '../LikeC4Diagram'
import type { LikeC4View } from '../LikeC4View'
import type { ReactLikeC4 } from '../ReactLikeC4'

type RegisteredCustomizables =
  | typeof LikeC4Diagram
  | typeof LikeC4View
  | typeof ReactLikeC4
  | typeof Logo
  | typeof LogoIcon
  | typeof ElementShape

export type Customizable<TComponent extends FC<any>, Name extends string> = TComponent & {
  readonly displayName: Name
}

export type CustomizableName = RegisteredCustomizables['displayName']

export type Customizables = {
  [K in CustomizableName]: Extract<RegisteredCustomizables, { displayName: K }> extends Customizable<infer Component, K>
    ? Component
    : never
}

export type PropsOf<FC> = FC extends (props: infer P) => any ? P : never

export type Wrapper<P> = (props: P & { Original: FC<P> }) => JSX.Element

/**
 * Marker copied onto wrap overrides so the registered shell can inject `Original`.
 * @internal
 */
export const WrappedMarker = Symbol.for('likec4.customizable.wrapped')

/**
 * A replacement or wrap override for a registered slot.
 */
export type CustomComponent<Original extends FC<any>> =
  | Original & {
    [WrappedMarker]?: never
  }
  | Wrapper<PropsOf<Original>> & {
    [WrappedMarker]: true
  }

/**
 * Partial map of slot overrides, see `customizeComponents` and `createCustomization`.
 *
 * @experimental
 */
export type CustomComponents = {
  [K in CustomizableName]?: CustomComponent<Customizables[K]>
}

/**
 * Overrides how Markdown values are converted to HTML.
 * Receives the Markdown source and the built-in `render` function.
 * Call `render` to keep LikeC4's Markdown pipeline, link handling and sanitization, or return your own HTML.
 *
 * @experimental
 */
export type MarkdownToHtml = (
  markdown: string,
  context: {
    /**
     * Renders Markdown with LikeC4's built-in pipeline.
     * Pass `options.highlight` to replace the built-in Prism syntax highlighting.
     */
    render: (markdown: string, options?: MarkdownRenderOptions) => string
  },
) => string
