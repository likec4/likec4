// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { useStore } from '@nanostores/react'
import { type PanelProps, Panel } from '@xyflow/react'
import { type ReadableAtom, atom, computed } from 'nanostores'
import { createContext, useContext, useLayoutEffect, useState } from 'react'

/**
 * Panels at the top of a canvas, headers of compounds stick right below them
 */
export type TopPanels = {
  /**
   * Bottom of the lowest panel in pixels from the top of the canvas, 0 without panels
   */
  readonly $bottom: ReadableAtom<number>
  /**
   * @returns stops the observation
   */
  readonly observe: (panel: HTMLElement) => () => void
}

const CANVAS = '.react-flow, .likec4-root'

/**
 * Bounding rectangles are wrong here: windows with a canvas open with a transform
 */
function bottomInCanvas(panel: HTMLElement, canvas: Element | null): number {
  let bottom = panel.offsetHeight
  for (let e: Element | null = panel; e && e !== canvas; e = (e as HTMLElement).offsetParent) {
    bottom += (e as HTMLElement).offsetTop
  }
  return bottom
}

export function createTopPanels(): TopPanels {
  const $panels = atom<ReadonlyMap<HTMLElement, number>>(new Map())
  return {
    $bottom: computed($panels, panels => Math.max(0, ...panels.values())),
    observe: panel => {
      const canvas = panel.closest(CANVAS)
      const measure = () => $panels.set(new Map($panels.get()).set(panel, bottomInCanvas(panel, canvas)))
      const observer = new ResizeObserver(measure)
      observer.observe(panel)
      if (canvas) {
        // Margins of the panels depend on its size
        observer.observe(canvas)
      }
      measure()
      return () => {
        observer.disconnect()
        const panels = new Map($panels.get())
        panels.delete(panel)
        $panels.set(panels)
      }
    },
  }
}

export const TopPanelsContext = createContext<TopPanels | null>(null)

const $noPanels = atom(0)

export function useTopPanelsBottom(panels: TopPanels | null): number {
  return useStore(panels?.$bottom ?? $noPanels)
}

/**
 * Ref for a panel at the top of the diagram: titles of compounds stick right below it,
 * when `enableStickyCompoundHeaders` is on.
 */
export function useTopPanelRef(): (panel: HTMLElement | null) => void {
  const panels = useContext(TopPanelsContext)
  const [panel, setPanel] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => panel && panels ? panels.observe(panel) : undefined, [panel, panels])
  return setPanel
}

export function TopPanel(props: PanelProps & { position: 'top-left' | 'top-center' | 'top-right' }) {
  return <Panel ref={useTopPanelRef()} {...props} />
}
