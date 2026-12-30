import type { Color, ElementStyle } from '@likec4/core/types'
import type { CSSProperties, HTMLAttributes, PropsWithChildren } from 'react'
import type { BaseNode, BaseNodeProps } from '../../base/types'
import { cx } from '@likec4/styles/css'
import { compoundNode } from '@likec4/styles/recipes'
import { m } from 'motion/react'
import { useContext, useState } from 'react'
import { clamp } from 'remeda'
import { MAX_COMPOUND_DEPTH } from '../../base/const'
import { StickyHeadersContext } from '../../base/StickyHeadersContext'
import { useLikeC4Styles } from '../../hooks/useLikeC4Styles'
import { CompoundStickyHeader } from './CompoundHeader'
import { CompoundHeaderContext } from './CompoundHeaderContext'

export type RequiredData = {
  color: Color
  depth: number
  style: ElementStyle
}

type CompoundNodeContainerProps = // & Omit<HTMLMotionProps<'div'>, 'children'>
  PropsWithChildren<
    HTMLAttributes<HTMLDivElement> & {
      layout?: boolean | 'position' | 'size' | 'preserve-aspect'
      layoutId?: string | undefined // from motion
      nodeProps: BaseNodeProps<BaseNode<RequiredData>>
    }
  >

export function CompoundNodeContainer({
  nodeProps: {
    id,
    selectable,
    data: {
      hovered: isHovered = false,
      dimmed: isDimmed = false,
      ...data
    },
  },
  className,
  children,
  style,
  ...rest
}: CompoundNodeContainerProps) {
  const styles = useLikeC4Styles()
  const stickyHeaders = useContext(StickyHeadersContext)
  const [stickyHeader, setStickyHeader] = useState<HTMLElement | null>(null)
  let opacity = clamp(data.style.opacity ?? 100, {
    min: 0,
    max: 100,
  })
  const isTransparent = opacity < 98

  const MIN_OPACITY = 50
  const borderOpacity = MIN_OPACITY + clamp((100 - MIN_OPACITY) * (opacity / 100), {
    min: 0,
    max: 100 - MIN_OPACITY,
  })

  const compoundClass = compoundNode({
    isTransparent,
    inverseColor: opacity < 70,
    borderStyle: data.style.border ?? (isTransparent ? styles.defaults.group.border : 'none'),
  })

  const depth = clamp(data.depth ?? 1, {
    min: 1,
    max: MAX_COMPOUND_DEPTH,
  })

  const dataAttributes = {
    'data-likec4-hovered': isHovered,
    'data-likec4-color': data.color,
    'data-compound-depth': depth,
    ...isDimmed !== false && {
      'data-likec4-dimmed': isDimmed,
    },
  }
  const opacityVars = {
    ['--_border-transparency']: `${borderOpacity}%`,
    ['--_compound-transparency']: `${opacity}%`,
  }

  return (
    <m.div
      className={cx(
        compoundClass,
        className,
      )}
      {...dataAttributes}
      tabIndex={-1}
      style={{
        ...style,
        ...opacityVars,
      }}
      {...rest as any}
    >
      {data.style.multiple && <div aria-hidden className="likec4-compound-multiple" />}
      <CompoundHeaderContext.Provider value={stickyHeader}>
        {children}
      </CompoundHeaderContext.Provider>
      {stickyHeaders && (
        <CompoundStickyHeader
          ref={setStickyHeader}
          element={stickyHeader}
          nodeId={id}
          selectable={selectable}
          headers={stickyHeaders}
          className={compoundClass}
          style={opacityVars as CSSProperties}
          {...dataAttributes}
        />
      )}
    </m.div>
  )
}
