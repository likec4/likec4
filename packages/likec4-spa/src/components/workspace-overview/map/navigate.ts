import type { BBox } from '@likec4/core'
import type { Viewport } from '@xyflow/react'
import { MinZoom } from '@likec4/diagram'
import { animate, mapValue, motionValue, stagger, styleEffect } from 'motion'
import { clamp } from 'remeda'

const MaxNavigateZoom = 2.5
const NavigateTimeoutMs = 750
const TopOffset = 50

export interface NavigateAnimationParams {
  readonly container: HTMLElement
  readonly viewport: Viewport
  readonly containerWidth: number
  readonly nodeId: string
  /** Absolute bounds of the project node. `width` is the node width. */
  readonly target: BBox
}

/**
 * Zooms the viewport onto a project and fades out the other projects.
 * Resolves when the animation ends, or after a timeout if it does not finish.
 * Resolves at once when the project node is not rendered.
 */
export function playNavigateAnimation(params: NavigateAnimationParams): Promise<void> {
  const { container, viewport, containerWidth, nodeId, target } = params
  const viewportElement = container.querySelector<HTMLElement>('.xyflow__viewport')
  const targetElement = container.querySelector<HTMLElement>(`.react-flow__node-project:is([data-id="${nodeId}"]) > *`)
  if (!viewportElement || !targetElement) {
    return Promise.resolve()
  }

  const nextZoom = clamp(containerWidth * 7 / 9 / target.width, { min: MinZoom, max: MaxNavigateZoom })
  const next = {
    x: Math.round(-nextZoom * target.x + (containerWidth - nextZoom * target.width) / 2),
    y: Math.round(-nextZoom * target.y) + TopOffset,
  }

  const otherNodes = container.querySelectorAll(
    `.react-flow__node-project:not([data-id="${nodeId}"]) > *`,
  )
  const otherNodesAnimation = animate(otherNodes, {
    opacity: 0,
    scale: .9,
  }, {
    visualDuration: .25,
    delay: stagger(.08, { from: 'center' }),
  })

  const progress = motionValue(1)
  const transform = mapValue(
    progress,
    [1, 0],
    [
      `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
      `translate(${next.x}px, ${next.y}px) scale(${nextZoom})`,
    ],
  )
  const cancelViewportAnimation = styleEffect(viewportElement, { transform })
  const cancelOpacityAnimation = styleEffect(targetElement, { opacity: progress })

  const targetAnimation = animate(progress, 0, {
    delay: otherNodes.length > 3 ? .25 : 0,
    type: 'spring',
    stiffness: 350,
    damping: 40,
    mass: 1.5,
    visualDuration: .55,
  })

  return Promise.race([
    targetAnimation.finished,
    sleep(NavigateTimeoutMs),
  ]).then(() => {
    cancelViewportAnimation()
    cancelOpacityAnimation()
    targetAnimation.stop()
    otherNodesAnimation.stop()
  })
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
