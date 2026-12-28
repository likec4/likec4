import type { BBox, XYPoint } from '@likec4/core/types'
// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { DefaultMap } from '@likec4/core'
import { type Cubic, cutCubic, parseCubics, printCubic } from './cubic-path'

/**
 * Lines are grouped by position on a grid with this step
 */
const TILE = 4096

/**
 * To paint a small part of the screen, the browser makes dashes for the whole path, not only for the part that is
 * visible there. So dashed paths have to be small.
 */
const DASHED_TILE = 256

/** Points on a piece to measure the distance to it */
const SAMPLES = 16

export type StaticLine = {
  id: string
  /**
   * SVG path of cubic curves with absolute coordinates, like `M0,0 C1,1 2,2 3,3`
   */
  path: string
  /**
   * Lines with the same style are drawn together
   */
  style: string
  isDashed: boolean
}

/** Pieces of dashed lines that are close to each other */
export type DashedPart = {
  id: string
  style: string
  box: BBox
  path: () => string
}

export type StaticLines = {
  /**
   * SVG paths, each has many whole lines
   */
  lines: Array<{ style: string; path: string; isDashed: boolean }>
  /**
   * Same dashed lines, cut into small parts. There are many of them, draw only visible ones
   */
  dashed: DashedPart[]
  /**
   * Arrows at the ends of the lines
   */
  arrows: Array<{ style: string; path: string }>
  /**
   * Line closest to the point, not further than the distance
   */
  lineAt: (point: XYPoint, distance: number) => string | null
}

const round = (n: number) => Math.round(n * 10) / 10

/** Same size as the arrow of other edges */
function arrow([, , , , x2, y2, x3, y3]: Cubic): string {
  const length = Math.hypot(x3 - x2, y3 - y2) || 1
  const dx = (x3 - x2) / length, dy = (y3 - y2) / length
  const point = (along: number, across: number) =>
    `${round(x3 + dx * along - dy * across)},${round(y3 + dy * along + dx * across)}`
  return `M${point(-7.2, -5.4)}L${point(7.2, 0)}L${point(-7.2, 5.4)}L${point(-5.4, 0)}Z`
}

function distanceTo([x0, y0, x1, y1, x2, y2, x3, y3]: Cubic, { x, y }: XYPoint): number {
  let min = Infinity
  let px = x0, py = y0
  for (let i = 1; i <= SAMPLES; i++) {
    const t = i / SAMPLES, s = 1 - t
    const qx = s ** 3 * x0 + 3 * s * s * t * x1 + 3 * s * t * t * x2 + t ** 3 * x3
    const qy = s ** 3 * y0 + 3 * s * s * t * y1 + 3 * s * t * t * y2 + t ** 3 * y3
    const vx = qx - px, vy = qy - py
    const k = Math.max(0, Math.min(1, ((x - px) * vx + (y - py) * vy) / (vx * vx + vy * vy || 1)))
    min = Math.min(min, Math.hypot(px + k * vx - x, py + k * vy - y))
    px = qx
    py = qy
  }
  return min
}

const tileOf = (n: number, size = TILE) => Math.floor(n / size)

const tileFor = ([x0, y0, , , , , x3, y3]: Cubic) => `${tileOf((x0 + x3) / 2)}:${tileOf((y0 + y3) / 2)}`

function boxOf(cubics: Cubic[]): BBox {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const [x0, y0, x1, y1, x2, y2, x3, y3] of cubics) {
    left = Math.min(left, x0, x1, x2, x3)
    top = Math.min(top, y0, y1, y2, y3)
    right = Math.max(right, x0, x1, x2, x3)
    bottom = Math.max(bottom, y0, y1, y2, y3)
  }
  return { x: left, y: top, width: right - left, height: bottom - top }
}

function dashedParts(style: string, cubics: Cubic[]): DashedPart[] {
  // Not one map with string keys, there may be hundreds of thousands of pieces
  const columns = new DefaultMap<number, DefaultMap<number, Cubic[]>>(() => new DefaultMap(() => []))
  for (const cubic of cubics) {
    for (const piece of cutCubic(cubic, DASHED_TILE)) {
      const [x0, y0, , , , , x3, y3] = piece
      columns.get(tileOf((x0 + x3) / 2, DASHED_TILE)).get(tileOf((y0 + y3) / 2, DASHED_TILE)).push(piece)
    }
  }
  return Array.from(columns).flatMap(([x, column]) =>
    Array.from(column, ([y, pieces]) => ({
      id: `${x}:${y}:${style}`,
      style,
      box: boxOf(pieces),
      path: () => pieces.map(printCubic).join(''),
    }))
  )
}

/**
 * Prepares many lines to be drawn with a few SVG elements:
 * lines that are close to each other and have the same style become one path.
 */
export function staticLines(lines: StaticLine[]): StaticLines {
  type Piece = { id: string; cubic: Cubic }
  const pieces = new Map<string, Piece[]>()
  const paths = new Map<string, { style: string; isDashed: boolean; line: string[]; arrow: string[] }>()
  const dashed = new DefaultMap<string, Cubic[]>(() => [])

  const pathsFor = (cubic: Cubic, { style, isDashed }: StaticLine) => {
    const key = `${tileFor(cubic)}:${style}`
    let found = paths.get(key)
    if (!found) {
      paths.set(key, found = { style, isDashed, line: [], arrow: [] })
    }
    return found
  }

  for (const line of lines) {
    const curves = parseCubics(line.path) ?? []
    const cubics = curves.flatMap(cubic => cutCubic(cubic, TILE))
    for (const cubic of curves) {
      pathsFor(cubic, line).line.push(printCubic(cubic))
    }
    if (line.isDashed) {
      dashed.get(line.style).push(...cubics)
    }
    for (const cubic of cubics) {
      const tile = tileFor(cubic)
      const tilePieces = pieces.get(tile)
      if (tilePieces) {
        tilePieces.push({ id: line.id, cubic })
      } else {
        pieces.set(tile, [{ id: line.id, cubic }])
      }
    }
    const last = cubics.at(-1)
    if (last) {
      pathsFor(last, line).arrow.push(arrow(last))
    }
  }

  const collect = (kind: 'line' | 'arrow') =>
    [...paths.values()].flatMap(({ style, isDashed, [kind]: parts }) =>
      parts.length > 0 ? { style, isDashed, path: parts.join('') } : []
    )

  return {
    lines: collect('line'),
    dashed: Array.from(dashed).flatMap(([style, cubics]) => dashedParts(style, cubics)),
    arrows: collect('arrow'),
    lineAt: (point, distance) => {
      let closest: string | null = null
      let min = distance
      // A piece is not larger than a tile, so it may only reach the next one
      for (let tx = tileOf(point.x) - 1; tx <= tileOf(point.x) + 1; tx++) {
        for (let ty = tileOf(point.y) - 1; ty <= tileOf(point.y) + 1; ty++) {
          for (const { id, cubic } of pieces.get(`${tx}:${ty}`) ?? []) {
            const [x0, y0, x1, y1, x2, y2, x3, y3] = cubic
            if (
              point.x < Math.min(x0, x1, x2, x3) - min || point.x > Math.max(x0, x1, x2, x3) + min
              || point.y < Math.min(y0, y1, y2, y3) - min || point.y > Math.max(y0, y1, y2, y3) + min
            ) {
              continue
            }
            const d = distanceTo(cubic, point)
            if (d < min) {
              min = d
              closest = id
            }
          }
        }
      }
      return closest
    },
  }
}
