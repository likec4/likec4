import { type ViewType, nonexhaustive } from '@likec4/core'
import { css, cx } from '@likec4/styles/css'
import { type IconProps, IconDirectionSignFilled, IconStack2, IconStarFilled, IconZoomScan } from '@tabler/icons-react'

const viewTypeIconCss = css({
  verticalAlign: 'middle',
  layerStyle: 'dimmed-group-icon',
})

const coloredViewIconCss = css({
  verticalAlign: 'middle',
  color: 'likec4.view',
})

/**
 * Icon of a view by its type (the index view: a star).
 * Dimmed by default, brighter when its group is hovered or focused;
 * `colored` paints it in the color of views (`likec4.view`) instead.
 */
export function ViewIcon(
  { type, view, colored = false, ...props }:
    & IconProps
    & {
      /**
       * Paint the icon in the color of views, not dimmed
       * @default false
       */
      colored?: boolean | undefined
    }
    & ({
      type: 'index' | ViewType
      view?: never
    } | {
      view:
        | { id: string; type: ViewType; _type?: never }
        | { id: string; _type: ViewType; type?: never }
      type?: never
    }),
) {
  const iconClass = cx(props.className, colored ? coloredViewIconCss : viewTypeIconCss)
  const viewType = type ?? (view.id === 'index' ? 'index' : (view._type ?? view.type))
  if (viewType === 'index') {
    return <IconStarFilled size={16} {...props} className={iconClass} />
  }
  if (viewType === 'element') {
    return <IconZoomScan size={18} stroke={2} {...props} className={iconClass} />
  }
  if (viewType === 'deployment') {
    return <IconStack2 size={18} stroke={1.5} {...props} className={iconClass} />
  }
  if (viewType === 'dynamic') {
    return <IconDirectionSignFilled size={18} {...props} className={iconClass} />
  }
  nonexhaustive(viewType)
}
