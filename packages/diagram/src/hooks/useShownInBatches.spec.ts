// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { describe, expect, it } from 'vitest'
import { nextBatch } from './useShownInBatches'

describe('nextBatch', () => {
  it('adds new ids in order, not more than the batch', () => {
    expect([...nextBatch(new Set(['a']), new Set(['c', 'a', 'b', 'd']), 2)]).toEqual(['c', 'a', 'b'])
  })

  it('removes all ids that are not visible', () => {
    expect([...nextBatch(new Set(['a', 'b', 'c']), new Set(['b']), 1)]).toEqual(['b'])
  })

  it('returns the same set when there is nothing to change', () => {
    const shown = new Set(['a', 'b'])
    expect(nextBatch(shown, new Set(['b', 'a']), 5)).toBe(shown)
  })
})
