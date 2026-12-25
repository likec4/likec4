import type { ElementShape } from '@likec4/core/styles'
import type { ComputedNodeStyle, Fqn, NodeId, ThemeColor, ViewId, ViewType } from '@likec4/core/types'
import { filterCompareView } from '@likec4/core/compute-view'
import { type LikeC4Model, viewTitle } from '@likec4/core/model'
import {
  type MarkdownRefActions,
  selectDiagramSnapshot,
  selectEditToggle,
  useDiagramSelector,
  useLikeC4Model,
} from '@likec4/diagram'
import { useStore } from '@nanostores/react'
import { deepEqual } from 'fast-equals'
import { useMemo } from 'react'
import { sortBy, values } from 'remeda'
import { useModelDiffState } from '../../../components/model-diff/state'
import { useLikeC4ProjectContext } from '../../../context/safeCtx'
import { useCurrentViewId } from '../../../hooks'
import { useTab } from '../ctx'
import { type ElementLook, elementLook } from './ShapeMark'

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

/** The shape and color of an element, as on the current view (with a model diff selected, as on its compare view) */
export function useElementLook(): (element: LikeC4Model.Element) => ElementLook {
  const model = useLikeC4Model()
  const viewId = useCurrentViewId()
  return element => elementLook(element, model, viewId)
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

/** A view that shows the element of the inspector */
export type ViewOfElement = {
  id: ViewId
  _type: ViewType
  title: string
  /** The view is of this element */
  isOwn: boolean
}

/**
 * The views that show the element, its own first. With a model diff selected, as they are in its compare mode:
 * an element the diff adds is on no view of the model
 */
export function useViewsOfElement(fqn: Fqn, model: LikeC4Model.Layouted): ViewOfElement[] {
  const diffViews = useStore(useLikeC4ProjectContext().$diffViews)
  const { mode } = useModelDiffState()

  return useMemo(() => {
    const views = new Map<ViewId, ViewOfElement>()
    for (const view of model.views()) {
      if (view.includesElement(fqn)) {
        views.set(view.id, {
          id: view.id,
          _type: view._type,
          title: view.titleOrId,
          isOwn: view._type === 'element' && view.viewOf?.id === fqn,
        })
      }
    }
    for (const compareView of values(diffViews ?? {})) {
      const view = filterCompareView(compareView, mode)
      if (!view.nodes.some(node => node.modelRef === fqn)) {
        views.delete(view.id)
      } else if (!views.has(view.id)) {
        views.set(view.id, {
          id: view.id,
          _type: view._type,
          title: viewTitle(view),
          isOwn: view._type === 'element' && view.viewOf === fqn,
        })
      }
    }
    return sortBy([...views.values()], v => (v.isOwn ? 0 : 1))
  }, [model, diffViews, mode, fqn])
}
