import type { Fqn, ViewId } from '@likec4/core/types'
import type { MarkdownRefActions } from '@likec4/diagram'
import { useMemo } from 'react'
import { useTab } from '../state/ctx'

/**
 * Links in a doc: an element shows in the inspector beside the text (it opens if it is closed),
 * a view in the tab, in place of the doc
 */
export function useDocRefActions(): MarkdownRefActions {
  const tab = useTab()
  return useMemo(() => ({
    openElement: (fqn: Fqn) => tab.send({ type: 'diagram.openElementDetails', subject: { type: 'element', fqn } }),
    openView: (viewId: ViewId) => tab.send({ type: 'diagram.navigateTo', viewId }),
  }), [tab])
}
