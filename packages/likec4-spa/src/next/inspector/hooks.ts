import type { ElementShape } from '@likec4/core/styles'
import type {
  ComputedNodeStyle,
  DeploymentFqn,
  DocSummary,
  Fqn,
  NodeId,
  ThemeColor,
  ViewId,
  ViewType,
} from '@likec4/core/types'
import { filterCompareView } from '@likec4/core/compute-view'
import { type LikeC4Model, viewTitle } from '@likec4/core/model'
import { selectDiagramSnapshot, selectEditToggle, useDiagramSelector } from '@likec4/diagram'
import { useStore } from '@nanostores/react'
import { deepEqual } from 'fast-equals'
import { useMemo } from 'react'
import { sortBy, values } from 'remeda'
import { useModelDiffState } from '../../components/model-diff/state'
import { useLikeC4ProjectContext } from '../../context/safeCtx'

/**
 * A node whose style can be changed: of a model element, or in a deployment view
 * of a deployment node or a deployed instance
 */
export type EditableNode = {
  id: NodeId
  /** What a style rule of the view takes: the element, or in a deployment view what is deployed */
  target: Fqn | DeploymentFqn
  /** Which model the target is of: the two have their own identifiers, and one may read as the other */
  of: 'model' | 'deployment'
  compound: boolean
  color: ThemeColor
  shape: ElementShape
  hasIcon: boolean
  style: ComputedNodeStyle
}

/** How such a node looks now */
function lookOf(data: {
  color: string
  shape: ElementShape
  icon?: string | null
  style?: ComputedNodeStyle
}): Pick<EditableNode, 'color' | 'shape' | 'hasIcon' | 'style'> {
  return {
    // such a node has a color of the theme
    color: data.color as ThemeColor,
    shape: data.shape,
    hasIcon: !!data.icon && data.icon !== 'none',
    style: data.style ?? {},
  }
}

/**
 * The nodes whose style can be changed, while the diagram is edited (none otherwise)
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
          target: data.modelFqn,
          of: 'model',
          compound: node.type === 'compound-element',
          ...lookOf(data),
        }]
      }
      // in a deployment view a style rule takes what is deployed, not its element
      case 'deployment':
      case 'compound-deployment': {
        const { data } = node
        return [{
          id: data.id,
          target: data.deploymentFqn,
          of: 'deployment',
          compound: node.type === 'compound-deployment',
          ...lookOf(data),
        }]
      }
      default:
        return []
    }
  })
}, deepEqual)

/**
 * The node of the element in the view, while the diagram is edited: null when it is not edited,
 * or the element is not a node of the view (in a deployment view the nodes are of what is deployed)
 */
export function useEditableNode(fqn: Fqn): EditableNode | null {
  return useDiagramSelector(selectEditableNodes).find(n => n.of === 'model' && n.target === fqn) ?? null
}

/**
 * The node of the deployment node or the deployed instance in the view, while the diagram is edited:
 * null when it is not edited, or it is not a node of the view
 */
export function useEditableDeploymentNode(fqn: DeploymentFqn): EditableNode | null {
  return useDiagramSelector(selectEditableNodes).find(n => n.of === 'deployment' && n.target === fqn) ?? null
}

const selectEditedView = selectDiagramSnapshot((snapshot): ViewId | null => {
  const { available, disabled, editing } = selectEditToggle(snapshot)
  return available && !disabled && editing ? snapshot.context.view.id : null
})

/** The view is the one of the diagram, and it is edited: its properties can be changed */
export function useIsViewEdited(viewId: ViewId): boolean {
  return useDiagramSelector(selectEditedView) === viewId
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

/**
 * The docs of the project that mention the element, by path
 */
export function useDocsOfElement(fqn: Fqn): ReadonlyArray<DocSummary> {
  const { docs, mentions } = useStore(useLikeC4ProjectContext().$docs)
  return useMemo(() => {
    // an element may be named as a property of `Object.prototype`
    const ids = Object.hasOwn(mentions.elements, fqn) ? mentions.elements[fqn] : undefined
    return ids ? docs.filter(d => ids.includes(d.id)) : []
  }, [docs, mentions, fqn])
}
