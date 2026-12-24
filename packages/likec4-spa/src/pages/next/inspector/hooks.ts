import type { ComputedNodeStyle, Fqn, NodeId, ThemeColor, ViewId } from '@likec4/core/types'
import { type ElementShape } from '@likec4/core/styles'
import {
  type MarkdownRefActions,
  selectDiagramSnapshot,
  selectEditToggle,
  useDiagramSelector,
} from '@likec4/diagram'
import { deepEqual } from 'fast-equals'
import { useMemo } from 'react'
import { useTab } from '../ctx'
import { useNavigateToView } from '../hooks'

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

/** A node of a model element, whose style can be changed */
export type EditableNode = {
  id: NodeId
  fqn: Fqn
  compound: boolean
  color: ThemeColor
  shape: ElementShape
  hasIcon: boolean
  style: ComputedNodeStyle
}

/**
 * The nodes of the model elements, while the diagram is edited (none otherwise)
 */
const selectEditableNodes = selectDiagramSnapshot((snapshot): EditableNode[] => {
  const { available, disabled, editing } = selectEditToggle(snapshot)
  if (!available || disabled || !editing) {
    return []
  }
  return snapshot.context.xynodes.flatMap((node): EditableNode[] => {
    switch (node.type) {
      case 'element':
      case 'compound-element':
      case 'seq-actor': {
        const { data } = node
        if (!data.modelFqn) {
          return []
        }
        return [{
          id: data.id,
          fqn: data.modelFqn,
          compound: node.type === 'compound-element',
          // a node of a model element has a color of the theme
          color: data.color as ThemeColor,
          shape: data.shape,
          hasIcon: !!data.icon && data.icon !== 'none',
          style: data.style ?? {},
        }]
      }
      default:
        return []
    }
  })
}, deepEqual)

/**
 * The node of the element in the view, while the diagram is edited: null when it is not edited,
 * or the element is not a node of the view
 */
export function useEditableNode(fqn: Fqn): EditableNode | null {
  return useDiagramSelector(selectEditableNodes).find(n => n.fqn === fqn) ?? null
}
