// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import { useEffect, useRef, useState } from 'react'
import { useCallbackRef } from './useCallbackRef'

const NONE: ReadonlySet<string> = new Set()

/**
 * Next step from the `shown` ids to the `visible` ones: drops all that are no longer visible,
 * adds at most `batch` new ones, in the order of `visible`.
 *
 * Returns the same set if there is nothing to change.
 */
export function nextBatch(
  shown: ReadonlySet<string>,
  visible: ReadonlySet<string>,
  batch: number,
): ReadonlySet<string> {
  const next = new Set<string>()
  let added = 0
  for (const id of visible) {
    if (shown.has(id)) {
      next.add(id)
    } else if (added < batch) {
      added++
      next.add(id)
    }
  }
  return added === 0 && next.size === shown.size ? shown : next
}

/**
 * Follows `visible`, but shows only a few new ids per frame,
 * so mounting many elements does not block pan and zoom.
 *
 * @param visible - ids to show, the most important first
 * @param batch - how many new ids may appear per frame
 */
export function useShownInBatches(visible: ReadonlySet<string>, batch: number): ReadonlySet<string> {
  const [shown, setShown] = useState(NONE)
  const frame = useRef<number | null>(null)
  const showNext = useCallbackRef(() => {
    frame.current = null
    setShown(nextBatch(shown, visible, batch))
  })
  useEffect(() => {
    // The pending frame is kept: if `visible` changes on every frame, a restarted one would never run
    if (frame.current === null && nextBatch(shown, visible, batch) !== shown) {
      frame.current = requestAnimationFrame(showNext)
    }
  }, [shown, visible, batch, showNext])
  useEffect(() => () => {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current)
      frame.current = null
    }
  }, [])
  return shown
}
