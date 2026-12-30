import { useEffect, useEffectEvent } from 'react'
import { type EscapeHandler, type EscapeLevel, escapeStack } from './escape-stack'

/**
 * While active, Escape is for this handler, unless something over it takes it first (see `EscapeStack`)
 *
 * @param onEscape may return false to pass the Escape on
 * @param level what it closes; `overlay` by default: over the whole shell
 */
export function useEscape(active: boolean, onEscape: EscapeHandler, level: EscapeLevel = 'overlay') {
  const handler = useEffectEvent(onEscape)
  useEffect(() => {
    if (!active) {
      return
    }
    return escapeStack.push(event => handler(event), level)
  }, [active, level])
}
