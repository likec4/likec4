// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { describe, expect, it } from 'vitest'
import { staticLines } from './static-lines'

const horizontal = (id: string, y: number, isDashed = false) => ({
  id,
  path: `M0,${y} C3000,${y} 7000,${y} 10000,${y}`,
  style: isDashed ? 'gray dashed' : 'gray solid',
  isDashed,
})

describe('staticLines', () => {
  it('draws lines with the same style together', () => {
    const { lines, arrows } = staticLines([horizontal('a', 0), horizontal('b', 100)])
    expect(lines).toHaveLength(1)
    expect(lines[0]?.path.match(/M/g)).toHaveLength(2)
    expect(arrows).toHaveLength(1)
    expect(arrows[0]?.path.match(/M/g)).toHaveLength(2)
  })

  it('cuts dashed lines and groups pieces by position', () => {
    const { lines } = staticLines([horizontal('a', 0, true), horizontal('b', 100, true)])
    expect(lines.length).toBeGreaterThan(1)
    for (const { style, path } of lines) {
      expect(style).toBe('gray dashed')
      expect(path.match(/M/g)?.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('finds the closest line', () => {
    const { lineAt } = staticLines([horizontal('a', 0), horizontal('b', 12), horizontal('c', 50000)])
    expect(lineAt({ x: 5000, y: 3 }, 10)).toBe('a')
    expect(lineAt({ x: 5000, y: 8 }, 10)).toBe('b')
    expect(lineAt({ x: 9990, y: 50004 }, 10)).toBe('c')
    expect(lineAt({ x: 5000, y: 40 }, 10)).toBeNull()
    expect(lineAt({ x: -50, y: 0 }, 10)).toBeNull()
  })

  it('finds lines across the borders of tiles', () => {
    const { lineAt } = staticLines([horizontal('a', 4095)])
    for (let x = 0; x <= 10000; x += 250) {
      expect(lineAt({ x, y: 4097 }, 10)).toBe('a')
    }
  })
})
