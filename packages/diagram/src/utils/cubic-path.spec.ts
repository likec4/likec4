// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { describe, expect, it } from 'vitest'
import { cutCubic, cutDashedPath, parseCubics, printCubic } from './cubic-path'

describe('parseCubics', () => {
  it('parses paths of React Flow, d3 and Graphviz splines', () => {
    const expected = [[0, 0, 1, -1, 2.5, 2, 3, 3], [3, 3, 4, 4, 5, 5, 6, 6]]
    expect(parseCubics('M0,0 C1,-1 2.5,2 3,3 M3,3 C4,4 5,5 6,6')).toEqual(expected)
    expect(parseCubics('M0,0C1,-1,2.5,2,3,3C4,4,5,5,6,6')).toEqual(expected)
    expect(parseCubics('M 0,0 C 1,-1 2.5,2 3,3 4,4 5,5 6,6')).toEqual(expected)
  })

  it('returns null for other commands', () => {
    expect(parseCubics('M0,0L10,0')).toBeNull()
    expect(parseCubics('M0,0 C1,1 2,2 3,3 A8 8 0 0 1 4,4')).toBeNull()
  })
})

describe('cutCubic', () => {
  it('returns pieces that continue each other and are not larger than the size', () => {
    const pieces = cutCubic([0, 0, 5000, 0, 5000, 20000, 10000, 20000], 2048)
    expect(pieces.length).toBeGreaterThan(8)
    expect(pieces.at(0)?.slice(0, 2)).toEqual([0, 0])
    expect(pieces.at(-1)?.slice(6)).toEqual([10000, 20000])
    pieces.forEach((piece, i) => {
      const [x0, y0, , , , , x3, y3] = piece
      expect(Math.abs(x3 - x0)).toBeLessThanOrEqual(2048)
      expect(Math.abs(y3 - y0)).toBeLessThanOrEqual(2048)
      const next = pieces[i + 1]
      if (next) {
        expect(next.slice(0, 2)).toEqual([x3, y3])
      }
    })
  })
})

describe('cutDashedPath', () => {
  it('keeps short paths and paths with other commands as they are', () => {
    const short = 'M0,0 C1,1 2,2 3,3'
    expect(cutDashedPath(short)).toEqual([short])
    const ortho = 'M0,0L10000,0L10000,10000'
    expect(cutDashedPath(ortho)).toEqual([ortho])
  })

  it('cuts long paths', () => {
    const pieces = cutDashedPath(printCubic([0, 0, 0, 3000, 0, 6000, 0, 9000]))
    expect(pieces.length).toBeGreaterThan(4)
    expect(pieces.at(0)).toMatch(/^M0,0C/)
    expect(pieces.at(-1)).toMatch(/0,9000$/)
  })
})
