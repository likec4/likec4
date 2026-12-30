import type { ElementModel } from '@likec4/core/model'
import type { ElementMentions } from './find-mentions'
import { useMemo } from 'react'
import { findMentions } from './find-mentions'

/**
 * Returns null if nothing links to the element
 */
export function useMentions(element: ElementModel | null): ElementMentions | null {
  return useMemo(() => {
    const mentions = element && findMentions(element.$model, element.id)
    const hasMentions = !!mentions && Object.values(mentions).some(sources => sources.length > 0)
    return hasMentions ? mentions : null
  }, [element])
}
