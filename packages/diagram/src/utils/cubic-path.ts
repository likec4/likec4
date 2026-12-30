// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//

/** Start, two control points, end */
export type Cubic = readonly [
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
]

/**
 * Parses SVG path of cubic curves with absolute coordinates, like `M0,0 C1,1 2,2 3,3`.
 *
 * @returns `null` if the path has anything else
 */
export function parseCubics(path: string): Cubic[] | null {
  const cubics: Cubic[] = []
  let x = NaN, y = NaN
  for (const [, command, args = ''] of path.matchAll(/([a-df-z])([^a-df-z]*)/gi)) {
    const numbers = (args.match(/-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/gi) ?? []).map(Number)
    if (command === 'M' && numbers.length === 2) {
      ;[x, y] = numbers as [number, number]
      continue
    }
    if (command !== 'C' || numbers.length === 0 || numbers.length % 6 !== 0) {
      return null
    }
    for (let i = 0; i < numbers.length; i += 6) {
      const [x1, y1, x2, y2, x3, y3] = numbers.slice(i, i + 6) as [number, number, number, number, number, number]
      cubics.push([x, y, x1, y1, x2, y2, x3, y3])
      x = x3
      y = y3
    }
  }
  return cubics
}

function halves([x0, y0, x1, y1, x2, y2, x3, y3]: Cubic): [Cubic, Cubic] {
  const ax = (x0 + x1) / 2, ay = (y0 + y1) / 2
  const bx = (x1 + x2) / 2, by = (y1 + y2) / 2
  const cx = (x2 + x3) / 2, cy = (y2 + y3) / 2
  const dx = (ax + bx) / 2, dy = (ay + by) / 2
  const ex = (bx + cx) / 2, ey = (by + cy) / 2
  const mx = (dx + ex) / 2, my = (dy + ey) / 2
  return [
    [x0, y0, ax, ay, dx, dy, mx, my],
    [mx, my, ex, ey, cx, cy, x3, y3],
  ]
}

/**
 * Cuts the curve into pieces that are not larger than the given size
 *
 * @param pieces - Where to add the pieces, there may be hundreds of thousands of them
 */
export function cutCubic(cubic: Cubic, size: number, pieces: Cubic[] = []): Cubic[] {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = cubic
  const width = Math.max(x0, x1, x2, x3) - Math.min(x0, x1, x2, x3),
    height = Math.max(y0, y1, y2, y3) - Math.min(y0, y1, y2, y3)
  if (width <= size && height <= size) {
    pieces.push(cubic)
  } else {
    const [first, second] = halves(cubic)
    cutCubic(first, size, pieces)
    cutCubic(second, size, pieces)
  }
  return pieces
}

const round = (n: number) => Math.round(n * 10) / 10

export function printCubic(cubic: Cubic): string {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = cubic.map(round)
  return `M${x0},${y0}C${x1},${y1} ${x2},${y2} ${x3},${y3}`
}

/**
 * Size of the pieces of long dashed lines
 */
const DASHED_PIECE = 2048

/**
 * The browser makes dashes along the whole line, even if only a small part of it is visible,
 * and paints long dashed lines very slowly. But it skips lines that are out of the view.
 *
 * @returns SVG paths to draw instead of the long one, or the same path if it is short
 */
export function cutDashedPath(path: string): [string, ...string[]] {
  const cubics = parseCubics(path) ?? []
  const pieces = cubics.flatMap(cubic => cutCubic(cubic, DASHED_PIECE))
  const [first, ...rest] = pieces.length > cubics.length ? pieces.map(printCubic) : []
  return first ? [first, ...rest] : [path]
}
