import { type ViewType, nonexhaustive } from '@likec4/core'
import { css, cx } from '@likec4/styles/css'
import { type IconProps, createReactComponent, IconStack2, IconStarFilled, IconZoomScan } from '@tabler/icons-react'

/**
 * Icon of a dynamic view: the frame of the element view icon (zoom-scan),
 * with a call and a response inside (the arrows of arrows-exchange)
 */
const IconDynamicView = createReactComponent('outline', 'likec4-dynamic-view', 'Likec4DynamicView', [
  ['path', { d: 'M3 7v-2a2 2 0 0 1 2 -2h2', key: 'svg-0' }],
  ['path', { d: 'M3 17v2a2 2 0 0 0 2 2h2', key: 'svg-1' }],
  ['path', { d: 'M17 3h2a2 2 0 0 1 2 2v2', key: 'svg-2' }],
  ['path', { d: 'M17 21h2a2 2 0 0 0 2 -2v-2', key: 'svg-3' }],
  ['path', { d: 'M8 10h8l-2.5 -2.5', key: 'svg-4' }],
  ['path', { d: 'M16 14h-8l2.5 2.5', key: 'svg-5' }],
])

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
    return <IconDynamicView size={18} stroke={2} {...props} className={iconClass} />
  }
  nonexhaustive(viewType)
}
