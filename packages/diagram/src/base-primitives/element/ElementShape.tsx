// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { ComputedNodeStyle, ElementShape as Shape, ShapeSize } from '@likec4/core/types'
import { nonexhaustive } from '@likec4/core'
import { elementShapeRecipe } from '@likec4/styles/recipes'
import { customizable } from '../../customization/customizable'
import { roundDpr } from '../../utils'

function cylinderSVGPath(diameter: number, height: number, tilt = 0.07) {
  const radius = Math.round(diameter / 2)
  // const tiltAdjustedHeight = height * Math.cos((tilt * Math.PI) / 2)
  const rx = radius
  const ry = roundDpr(tilt * radius)
  const tiltAdjustedHeight = height - 2 * ry

  const path = `  M ${diameter},${ry}
        a ${rx},${ry} 0,0,0 ${-diameter} 0
        l 0,${tiltAdjustedHeight}
        a ${rx},${ry} 0,0,0 ${diameter} 0
        l 0,${-tiltAdjustedHeight}
        z
        `
    .replace(/\s+/g, ' ')
    .trim()
  return {
    path,
    ry,
    rx,
  }
}

function docSVGPath(width: number, height: number) {
  const waveHeight = height / 8
  const baseY = roundDpr(height - waveHeight / 2)
  const amplitude = roundDpr(height / 6)
  const radius = 6

  const path = `
    M 0 ${baseY}
    V ${radius}
    Q 0 0 ${radius} 0
    H ${width - radius}
    Q ${width} 0 ${width} ${radius}
    V ${baseY}
    C ${roundDpr(width * 0.75)} ${baseY + amplitude}, ${roundDpr(width * 0.5)} ${baseY - amplitude}, 0 ${baseY}
  `
    .replace(/\s+/g, ' ')
    .trim()

  return {
    path,
  }
}

function bucketSVGPath(width: number, height: number) {
  const cx = width / 2
  const topRx = roundDpr(cx)
  const topRy = roundDpr(Math.min(height / 8, topRx * 0.08))
  const bottomRx = roundDpr(topRx * 0.8)
  const bottomRy = roundDpr(topRy * 1.05)
  const topY = topRy
  const bottomY = height - bottomRy
  const leftBottomX = cx - bottomRx

  const path = `
    M ${width},${topY}
    a ${topRx},${topRy} 0,0,0 ${-width} 0
    L ${leftBottomX},${bottomY}
    a ${bottomRx},${bottomRy} 0,0,0 ${bottomRx * 2} 0
    Z
  `
    .replace(/\s+/g, ' ')
    .trim()

  return {
    path,
    topRx,
    topRy,
    bottomRx,
    bottomRy,
  }
}

function queueSVGPath(width: number, height: number, tilt = 0.185) {
  const diameter = height
  const radius = Math.round(diameter / 2)
  const ry = radius
  const rx = roundDpr((diameter / 2) * tilt)
  const tiltAdjustedWidth = width - 2 * rx

  const path = `
    M ${rx},0
    a ${rx},${ry} 0,0,0 0 ${diameter}
    l ${tiltAdjustedWidth},0
    a ${rx},${ry} 0,0,0 0 ${-diameter}
    z`
    .replace(/\s+/g, ' ')
    .trim()
  return {
    path,
    ry,
    rx,
  }
}

const agentGeometry = (h: number) => ({
  earW: 14,
  earH: Math.min(Math.round(h * 0.38), 150),
  stemW: 6,
  stemH: 22,
  ballR: 9,
} as const)

/**
 * Silhouette of the agent (body, ears and antenna), grown by `pad` on every side
 */
function agentSVGPath(w: number, h: number, pad = 0) {
  const { earW, stemW, stemH, ballR, earH } = agentGeometry(h)
  const r = 6 + pad
  const er = 3 + pad
  const cx = w / 2
  const sw = stemW / 2 + pad
  const R = ballR + pad
  const jy = roundDpr(-stemH + Math.sqrt(R * R - sw * sw))
  const left = -pad
  const right = w + pad
  const top = -pad
  const bottom = h + pad
  const earTop = (h - earH) / 2 - pad
  const earBottom = (h + earH) / 2 + pad
  const earLeft = -(earW - 2) - pad
  const earRight = w + (earW - 2) + pad

  return `
    M ${left + r},${top}
    H ${cx - sw}
    V ${jy}
    A ${R} ${R} 0 1 1 ${cx + sw} ${jy}
    V ${top}
    H ${right - r}
    A ${r} ${r} 0 0 1 ${right} ${top + r}
    V ${earTop}
    H ${earRight - er}
    A ${er} ${er} 0 0 1 ${earRight} ${earTop + er}
    V ${earBottom - er}
    A ${er} ${er} 0 0 1 ${earRight - er} ${earBottom}
    H ${right}
    V ${bottom - r}
    A ${r} ${r} 0 0 1 ${right - r} ${bottom}
    H ${left + r}
    A ${r} ${r} 0 0 1 ${left} ${bottom - r}
    V ${earBottom}
    H ${earLeft + er}
    A ${er} ${er} 0 0 1 ${earLeft} ${earBottom - er}
    V ${earTop + er}
    A ${er} ${er} 0 0 1 ${earLeft + er} ${earTop}
    H ${left}
    V ${top + r}
    A ${r} ${r} 0 0 1 ${left + r} ${top}
    Z
  `
    .replace(/\s+/g, ' ')
    .trim()
}

const PersonIcon = {
  width: 115,
  height: 120,
  path:
    `M57.9197 0C10.9124 0 33.5766 54.75 33.5766 54.75C38.6131 62.25 45.3285 60.75 45.3285 66C45.3285 70.5 39.4526 72 33.5766 72.75C24.3431 72.75 15.9489 71.25 7.55474 84.75C2.51825 93 0 120 0 120H115C115 120 112.482 93 108.285 84.75C99.8905 70.5 91.4963 72.75 82.2628 72C76.3869 71.25 70.5109 69.75 70.5109 65.25C70.5109 60.75 77.2263 62.25 82.2628 54C82.2628 54.75 104.927 0 57.9197 0V0Z`,
} as const

const ComponentTopLeftRect = ({ index, size }: { index: number; size: ShapeSize }) => {
  let width: number, height: number, offsetX: number, offsetY: number, between: number
  switch (size) {
    case 'xs':
    case 'sm': {
      width = 40
      height = 18
      offsetX = -16
      offsetY = 16
      between = 10
      break
    }
    case 'md': {
      width = 60
      height = 26
      offsetX = -20
      offsetY = 22
      between = 14
      break
    }
    case 'lg':
    case 'xl': {
      width = 70
      height = 32
      offsetX = -24
      offsetY = 32
      between = 18
      break
    }
    default: {
      nonexhaustive(size)
    }
  }
  return (
    <rect
      x={offsetX}
      y={offsetY + (height + between) * index}
      width={width}
      height={height}
      rx={3}
      className="top-left-rect"
      strokeWidth={2} />
  )
}

type ShapeSvgProps = {
  shape: Exclude<Shape, 'rectangle'>
  size?: ShapeSize | undefined
  w: number
  h: number
  /**
   * Rendering the copy behind the main shape (`multiple`),
   * where protruding decorations are omitted
   */
  isStacked?: boolean | undefined
}
function ShapeSvg({ shape, w, h, size = 'md', isStacked = false }: ShapeSvgProps) {
  switch (shape) {
    case 'component': {
      return (
        <>
          <rect
            width={w}
            height={h}
            rx={6}
            strokeWidth={0} />
          <ComponentTopLeftRect index={0} size={size} />
          <ComponentTopLeftRect index={1} size={size} />
        </>
      )
    }
    case 'mobile': {
      return (
        <>
          <rect
            width={w}
            height={h}
            rx={6}
            data-likec4-fill="mix-stroke"
            strokeWidth={0}
          />
          <g data-likec4-fill="fill" strokeWidth={0}>
            <circle cx={17} cy={h / 2} r={12} />
            <rect x={33} y={12} width={w - 44} height={h - 24} rx={5} />
          </g>
        </>
      )
    }
    case 'document': {
      const { path } = docSVGPath(w, h)

      return (
        <path
          d={path}
          data-likec4-fill="fill"
          strokeWidth={2}
        />
      )
    }
    case 'browser': {
      return (
        <>
          <rect
            width={w}
            height={h}
            rx={6}
            data-likec4-fill="mix-stroke"
            strokeWidth={0}
          />
          <g data-likec4-fill="fill" strokeWidth={0}>
            <circle cx={16} cy={17} r={7} />
            <circle cx={36} cy={17} r={7} />
            <circle cx={56} cy={17} r={7} />
            <rect x={70} y={8} width={w - 80} height={17} rx={4} />
            <rect x={10} y={32} width={w - 20} height={h - 42} rx={4} />
          </g>
        </>
      )
    }
    case 'person': {
      return (
        <>
          <rect
            width={w}
            height={h}
            rx={6}
            strokeWidth={0} />
          <svg
            x={w - PersonIcon.width - 6}
            y={h - PersonIcon.height}
            width={PersonIcon.width}
            height={PersonIcon.height}
            viewBox={`0 0 ${PersonIcon.width} ${PersonIcon.height}`}
            data-likec4-fill="mix-stroke"
          >
            <path
              strokeWidth={0}
              d={PersonIcon.path} />
          </svg>
        </>
      )
    }
    case 'queue': {
      const { path, rx, ry } = queueSVGPath(w, h)
      return (
        <>
          <path d={path} strokeWidth={2} />
          <ellipse cx={rx} cy={ry} ry={ry - 0.75} rx={rx} data-likec4-fill="mix-stroke" strokeWidth={2} />
        </>
      )
    }
    case 'bucket': {
      const { path, topRx, topRy } = bucketSVGPath(w, h)
      return (
        <>
          <path d={path} strokeWidth={2} />
          <ellipse
            cx={w / 2}
            cy={topRy}
            rx={topRx}
            ry={topRy}
            data-likec4-fill="mix-stroke"
            strokeWidth={2}
          />
        </>
      )
    }
    case 'storage':
    case 'cylinder': {
      const { path, rx, ry } = cylinderSVGPath(w, h)
      return (
        <>
          <path d={path} strokeWidth={2} />
          <ellipse
            cx={rx}
            cy={ry}
            ry={ry}
            rx={rx - 0.75}
            data-likec4-fill="mix-stroke"
            strokeWidth={2} />
        </>
      )
    }
    case 'agent': {
      const { earW, earH, stemW, stemH, ballR } = agentGeometry(h)
      const earY = (h - earH) / 2
      return (
        <>
          {/* ears and antenna are drawn first, so the body covers their overlap */}
          {!isStacked && (
            <g data-likec4-fill="mix-stroke" strokeWidth={0}>
              <rect x={-earW + 2} y={earY} width={earW} height={earH} rx={3} />
              <rect x={w - 2} y={earY} width={earW} height={earH} rx={3} />
              <rect x={(w - stemW) / 2} y={-stemH} width={stemW} height={stemH + 2} />
              <circle cx={w / 2} cy={-stemH} r={ballR} />
            </g>
          )}
          <rect
            width={w}
            height={h}
            rx={6}
            strokeWidth={0} />
        </>
      )
    }
    default: {
      return nonexhaustive(shape)
    }
  }
}

/**
 * When element is selected, this component is used to render the indicator
 */
function ShapeSvgOutline({ shape, w, h }: ShapeSvgProps) {
  let svg
  switch (shape) {
    case 'bucket':
      svg = (
        <g transform="translate(-3 -3)">
          <path d={bucketSVGPath(w + 6, h + 6).path} />
        </g>
      )
      break
    case 'queue':
      svg = (
        <g transform="translate(-3 -3)">
          <path d={queueSVGPath(w + 6, h + 6).path} />
        </g>
      )
      break
    case 'document':
      svg = (
        <g transform="translate(-3 -3)">
          <path d={docSVGPath(w + 6, h + 6).path} />
        </g>
      )
      break
    case 'agent':
      svg = <path d={agentSVGPath(w, h, 3)} />
      break
    case 'storage':
    case 'cylinder': {
      svg = (
        <g transform="translate(-3 -3)">
          <path d={cylinderSVGPath(w + 6, h + 6).path} />
        </g>
      )
      break
    }
    default: {
      svg = (
        <rect
          x={-3}
          y={-3}
          width={w + 6}
          height={h + 6}
          rx={8} />
      )
      break
    }
  }
  return <g className={'likec4-shape-outline'}>{svg}</g>
}
type RequiredData = {
  shape: Shape
  width: number
  height: number
  style?: ComputedNodeStyle
}

export type ElementShapeProps = {
  data: RequiredData
  width?: number | undefined
  height?: number | undefined
  /**
   * @default true
   */
  showSelectionOutline?: boolean | undefined
}

/**
 * Shape of the element node.
 *
 * Customizable slot `ElementShape`: the replacement is rendered for every node
 * (and wherever else the shape is shown), so keep it cheap and memoize heavy computations.
 */
export const ElementShape = /* @__PURE__ */ customizable('ElementShape')(function ElementShape(
  { data, width, height, showSelectionOutline = true }: ElementShapeProps,
) {
  let w = !!width && width > 10 ? width : data.width
  let h = !!height && height > 10 ? height : data.height
  const isMultiple = data.style?.multiple ?? false

  const borderStyle = data.style?.border ?? 'none'
  const withBorder = borderStyle !== 'none'

  // The shape is purely decorative — the node's text is exposed through its
  // accessible label, so hide the shape from assistive technologies to avoid
  // announcing it as an unlabeled image.
  if (data.shape === 'rectangle') {
    return (
      <div
        aria-hidden
        style={{
          borderStyle,
        }}
        className={elementShapeRecipe({
          shapetype: 'html',
          withBorder,
          withOutline: showSelectionOutline,
        })}>
        {isMultiple && <div className={'likec4-shape-multiple'} />}
        <div className={'likec4-shape-outline'} />
      </div>
    )
  }

  const className = elementShapeRecipe({
    shapetype: 'svg',
    withOutline: showSelectionOutline,
  })

  return (
    <>
      {isMultiple && (
        <svg aria-hidden className={className} data-likec4-shape-multiple="true" viewBox={`0 0 ${w} ${h}`}>
          <ShapeSvg shape={data.shape} size={data.style?.size} w={w} h={h} isStacked />
        </svg>
      )}
      <svg aria-hidden className={className} viewBox={`0 0 ${w} ${h}`}>
        <ShapeSvgOutline shape={data.shape} w={w} h={h} />
        <ShapeSvg shape={data.shape} size={data.style?.size} w={w} h={h} />
      </svg>
    </>
  )
})
