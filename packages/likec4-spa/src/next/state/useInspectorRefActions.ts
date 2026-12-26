import type { Fqn, ViewId } from '@likec4/core/types'
import type { MarkdownRefActions } from '@likec4/diagram'
import { useMemo } from 'react'
import { useTab } from './ctx'

/**
 * Links in the Markdown of the inspector: an element shows in the inspector (with a way back), a view in the tab
 */
export function useInspectorRefActions(): MarkdownRefActions {
  const tab = useTab()
  return useMemo(() => ({
    openElement: (fqn: Fqn) => tab.send({ type: 'inspector.show', subject: { type: 'element', fqn } }),
    openView: (viewId: ViewId) => tab.send({ type: 'diagram.navigateTo', viewId }),
  }), [tab])
}
