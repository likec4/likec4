import type { NonEmptyArray } from './_common'
import type * as scalar from './scalar'
import type { BorderStyle, ElementShape, IconSize, ShapeSize, SpacingSize, TextSize, ThemeColor } from './styles'
import type { LayoutedView } from './view'
import type { AutoLayoutDirection, EdgeRouting } from './view-common'

export namespace ViewChange {
  export interface ChangeElementStyle {
    op: 'change-element-style'
    style: {
      border?: BorderStyle
      opacity?: number
      shape?: ElementShape
      color?: ThemeColor
      size?: ShapeSize
      padding?: SpacingSize
      textSize?: TextSize
      iconSize?: IconSize
    }
    targets: NonEmptyArray<scalar.Fqn | scalar.DeploymentFqn>
  }

  export interface SaveViewSnapshot {
    op: 'save-view-snapshot'
    layout: LayoutedView
  }

  export interface ResetManualLayout {
    op: 'reset-manual-layout'
  }

  export interface ChangeAutoLayout {
    op: 'change-autolayout'
    layout: {
      direction: AutoLayoutDirection
      nodeSep?: number | null
      rankSep?: number | null
      compoundSep?: number | null
    }
  }

  export interface ChangeRouting {
    op: 'change-routing'
    routing: EdgeRouting
  }

  export interface ChangeProperty {
    op: 'change-property'
    /**
     * Change title
     */
    title?: string
    /**
     * Change description
     */
    description?: scalar.MarkdownOrString
    /**
     * Replace tags
     */
    tags?: scalar.Tag[]
  }
}

export type ViewChange =
  | ViewChange.ChangeElementStyle
  | ViewChange.SaveViewSnapshot
  | ViewChange.ResetManualLayout
  | ViewChange.ChangeAutoLayout
  | ViewChange.ChangeRouting
  | ViewChange.ChangeProperty
