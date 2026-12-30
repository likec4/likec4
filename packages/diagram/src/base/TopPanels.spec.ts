// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTopPanels } from './TopPanels'

type FakeElement = { offsetTop: number; offsetHeight: number; offsetParent: FakeElement | null }

const canvas: FakeElement = { offsetTop: 100, offsetHeight: 800, offsetParent: null }

const panel = (offsetTop: number, offsetHeight: number, offsetParent = canvas) => {
  const element = { offsetTop, offsetHeight, offsetParent, closest: () => canvas }
  return element as typeof element & HTMLElement
}

describe('createTopPanels', () => {
  const resize = new Map<unknown, () => void>()

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private targets: unknown[] = []
        constructor(private callback: () => void) {}
        observe(target: unknown) {
          this.targets.push(target)
          resize.set(target, this.callback)
        }
        disconnect() {
          this.targets.forEach(target => resize.delete(target))
        }
      },
    )
  })

  afterEach(() => {
    resize.clear()
    vi.unstubAllGlobals()
  })

  it('is at the top of the canvas without panels', () => {
    expect(createTopPanels().$bottom.get()).toBe(0)
  })

  it('takes the lowest panel', () => {
    const panels = createTopPanels()
    panels.observe(panel(15, 30))
    panels.observe(panel(15, 28))
    expect(panels.$bottom.get()).toBe(45)
  })

  it('measures from the canvas, not from the closest positioned parent', () => {
    const panels = createTopPanels()
    panels.observe(panel(2, 40, { offsetTop: 12, offsetHeight: 200, offsetParent: canvas }))
    expect(panels.$bottom.get()).toBe(54)
  })

  it.each(['panel', 'canvas'])('follows the size of the %s', (target) => {
    const panels = createTopPanels()
    const element = panel(12, 40)
    panels.observe(element)
    element.offsetTop = 10
    element.offsetHeight = 32
    resize.get(target === 'panel' ? element : canvas)!()
    expect(panels.$bottom.get()).toBe(42)
  })

  it('forgets the panel that is gone', () => {
    const panels = createTopPanels()
    panels.observe(panel(15, 30))
    const stop = panels.observe(panel(15, 60))
    expect(panels.$bottom.get()).toBe(75)
    stop()
    expect(panels.$bottom.get()).toBe(45)
  })
})
