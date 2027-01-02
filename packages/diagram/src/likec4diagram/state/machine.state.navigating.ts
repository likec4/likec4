import type { NodeId } from '@likec4/core/types'
import type { Viewport } from '@xyflow/system'
import type { Types } from '../types'
import { BBox } from '@likec4/core/geometry'
import { invariant } from '@likec4/core/utils'
import { isTruthy } from 'remeda'
import { assertEvent } from 'xstate'
import { roundDpr } from '../../utils/roundDpr'
import { parsePaddings } from '../../utils/xyflow'
import { convertToXYFlow } from '../convert-to-xyflow'
import { mergeXYNodesEdges } from './assign'
import {
  cancelFitDiagram,
  raiseSetViewport,
} from './machine.actions'
import { machine, targetState, to } from './machine.setup'
import {
  type RectOrCanvas,
  type ScreenRect,
  crossfadeTransition,
  DIVE_DURATION,
  diveTransition,
  prefersReducedMotion,
} from './navigation-dive'
import {
  calcViewportForBounds,
  calcViewportForWidth,
  findCorrespondingNode,
  findNodeToFocus,
  isFittedByWidth,
  nodeRef,
  typedSystem,
  viewBounds,
} from './utils'

/**
 * If the user navigates back or forward using the browser's back/forward buttons,
 * update the navigation history and return to the previous or next view.
 */
const handleBrowserForwardBackward = () =>
  machine.assign(({ context, event }) => {
    assertEvent(event, 'update.view')

    const projectId = event.projectId ?? context.projectId
    if (projectId !== context.projectId) {
      return {
        navigationHistory: {
          currentIndex: 0,
          history: [],
        },
      }
    }

    let {
      lastOnNavigate,
      navigationHistory: {
        currentIndex,
        history,
      },
    } = context
    const stepCurrent = history[currentIndex]
    if (!stepCurrent || stepCurrent.viewId === event.view.id || !!lastOnNavigate) {
      return {}
    }
    const stepBack = currentIndex > 0 ? history.at(currentIndex - 1) : null
    if (stepBack && stepBack.viewId === event.view.id) {
      return {
        navigationHistory: {
          currentIndex: currentIndex - 1,
          history,
        },
        lastOnNavigate: null,
      }
    }
    const stepForward = currentIndex < history.length - 1 ? history.at(currentIndex + 1) : null
    if (stepForward && stepForward.viewId === event.view.id) {
      return {
        navigationHistory: {
          currentIndex: currentIndex + 1,
          history,
        },
        lastOnNavigate: null,
      }
    }

    if (event.view._type === 'element' && event.view.viewOf) {
      const toRef = event.view.viewOf
      const existingNode = context.xynodes.find(n => nodeRef(n) === toRef)
      if (existingNode) {
        return {
          lastOnNavigate: {
            fromView: context.view.id,
            toView: event.view.id,
            fromNode: existingNode.id as NodeId,
          },
        }
      }
    }
    return {}
  })

/** The focus or the walkthrough that starts once the view is shown: gone if another view comes meanwhile */
const AFTER_NAVIGATION = 'afterNavigation'

/**
 * Shows the view of the `update.view` event, and moves the camera to it.
 * With `viewTransitions` (experimental), the camera goes through an element both views show,
 * or the views crossfade; without, it moves towards the next viewport.
 */
const updateView = ({ viewTransitions }: { viewTransitions: boolean }) =>
  machine.enqueueActions(({ enqueue, context, event, check }) => {
    assertEvent(event, 'update.view')
    enqueue.cancel(AFTER_NAVIGATION)
    const {
      xyflow,
      navigationHistory: {
        currentIndex,
        history,
      },
    } = context

    const projectId = event.projectId ?? context.projectId
    const isAnotherProject = projectId !== context.projectId
    if (isAnotherProject) {
      enqueue.assign({
        projectId,
      })
      if (check('enabled: Search')) {
        enqueue.sendTo(typedSystem.searchActor, {
          type: 'reset',
        })
      }
    }

    // We are navigating to a new view, so we don't want to collapse any flows
    const collapsedSequenceFlows = {}

    const eventWithXYData = 'xynodes' in event ? event : {
      ...event,
      ...convertToXYFlow({
        currentViewId: context.view.id,
        dynamicViewVariant: context.dynamicViewVariant,
        // Navigating to a (potentially different) view always resets the graph variant
        elementViewVariant: 'diagram',
        view: event.view,
        where: context.where,
        collapsedSequenceFlows,
      }),
    }

    invariant(xyflow, 'xyflow is not initialized')

    const currentViewport = xyflow.getViewport()

    // The dive sets the viewport on every frame: what moves the camera next waits for its end
    let diveDelay = 0

    /**
     * Experiment: the transition through an element both views show, by what becomes of it:
     * - it opens (a leaf becomes a compound, or the new view lacks it): into it
     * - it closes (a compound becomes a leaf): out of it, the old view shrinks into it
     * - it stays what it was: it is the anchor, from its old place to its new one
     * What is not the element, or in it, dims in the old picture. False when it does not apply.
     */
    const diveThrough = (ref: string | null | undefined, target: Viewport): boolean => {
      const domNode = context.xystore.getState().domNode
      if (!viewTransitions || !ref || !domNode || isAnotherProject || prefersReducedMotion()) {
        return false
      }
      const before = context.xynodes.find(n => nodeRef(n) === ref)
      const internal = before ? xyflow.getInternalNode(before.id) : null
      if (!before || !internal) {
        return false
      }
      const after = eventWithXYData.xynodes.find(n => nodeRef(n) === ref)
      const { x, y, zoom } = currentViewport
      const was: ScreenRect = {
        x: internal.internals.positionAbsolute.x * zoom + x,
        y: internal.internals.positionAbsolute.y * zoom + y,
        width: (internal.measured.width ?? internal.width ?? 0) * zoom,
        height: (internal.measured.height ?? internal.height ?? 0) * zoom,
      }
      const lands: ScreenRect | null = after
        ? {
          x: after.data.x * target.zoom + target.x,
          y: after.data.y * target.zoom + target.y,
          width: (after.width ?? after.initialWidth ?? 0) * target.zoom,
          height: (after.height ?? after.initialHeight ?? 0) * target.zoom,
        }
        : null

      let from: RectOrCanvas
      let to: RectOrCanvas
      switch (true) {
        // stays what it was: the anchor
        case !!lands && isCompound(before) === isCompound(after!): {
          from = was
          to = lands!
          break
        }
        // closes: out of it
        case !!lands && isCompound(before): {
          from = 'canvas'
          to = lands!
          break
        }
        // opens: into it
        default: {
          from = was
          to = 'canvas'
        }
      }

      // The element and what is in it, with the edges between them
      const nodes = new Set<string>([before.id])
      let grew = true
      while (grew) {
        grew = false
        for (const n of context.xynodes) {
          if (n.parentId && nodes.has(n.parentId) && !nodes.has(n.id)) {
            nodes.add(n.id)
            grew = true
          }
        }
      }
      const edges = new Set(
        context.xyedges.filter(e => nodes.has(e.source) && nodes.has(e.target)).map(e => e.id),
      )

      diveTransition({
        domNode,
        from,
        to,
        target,
        keep: { nodes, edges },
        closesInto: to !== 'canvas' && from === 'canvas' ? after?.id : undefined,
        setViewport: viewport => void xyflow.setViewport(viewport),
      })
      diveDelay = DIVE_DURATION + 60
      return true
    }

    const viewOf = (view: typeof context.view) => view._type === 'element' ? view.viewOf ?? null : null

    /**
     * Without a node clicked: the element to go through, of those both views show. The one searched for,
     * then the subject of the new view, then of the old one, then the largest in the new view
     */
    const sharedAnchor = (): string | null => {
      const oldRefs = new Set<string>(context.xynodes.map(nodeRef).filter(isTruthy))
      const newNodes = eventWithXYData.xynodes
      const isShared = (ref: string | null | undefined): ref is string =>
        !!ref && oldRefs.has(ref) && newNodes.some(n => nodeRef(n) === ref)
      const { focusOnElement, focusOnNode } = context.lastOnNavigate ?? {}
      for (const ref of [focusOnElement ?? focusOnNode, viewOf(eventWithXYData.view), viewOf(context.view)]) {
        if (isShared(ref)) {
          return ref
        }
      }
      let largest: string | null = null
      let area = 0
      for (const node of newNodes) {
        const ref = nodeRef(node)
        const a = (node.width ?? node.initialWidth ?? 0) * (node.height ?? node.initialHeight ?? 0)
        if (ref && oldRefs.has(ref) && a > area) {
          largest = ref
          area = a
        }
      }
      return largest
    }

    /**
     * Nothing to go through: the new view in its place at once, the old one dissolving over it
     */
    const crossfade = (target: Viewport): boolean => {
      const domNode = context.xystore.getState().domNode
      if (!viewTransitions || !domNode) {
        return false
      }
      crossfadeTransition({
        domNode,
        target,
        setViewport: viewport => void xyflow.setViewport(viewport),
      })
      return true
    }

    const calcZoomTowardsNextViewport = (nextViewport: Viewport) => {
      // When navigating to a different project, we don't want to animate the zoom
      if (isAnotherProject) {
        return nextViewport.zoom
      }
      const zoom = currentViewport.zoom
      const diff = nextViewport.zoom - zoom

      // If the difference is less than 10% of the current zoom, change zoom to the target zoom
      if (Math.abs(diff * 100 / zoom) < 10) {
        return nextViewport.zoom
      }

      // Make 80% zoom step towards the target viewport if zooming out,
      // and 60% if zooming in, to make the transition smoother
      const coef = diff < 0 ? 0.8 : 0.6
      return Math.trunc(10000 * (zoom + diff * coef)) / 10000
    }

    // Move towards the next viewport and raise set viewport if needed
    const moveTowardsNextViewport = (nextViewport: Viewport) => {
      const zoom = calcZoomTowardsNextViewport(nextViewport)

      if (zoom !== nextViewport.zoom) {
        xyflow.setViewport({
          x: roundDpr(nextViewport.x * (1 + currentViewport.zoom - zoom)),
          y: roundDpr(nextViewport.y * (1 + currentViewport.zoom - zoom)),
          zoom,
        })
        enqueue(raiseSetViewport({
          delay: 100,
          viewport: nextViewport,
        }))
      } else {
        xyflow.setViewport(nextViewport, { duration: 0 })
      }
    }

    const fromHistory = history[currentIndex]
    if (fromHistory && fromHistory.viewId === eventWithXYData.view.id) {
      const {
        focusedNode: wasFocused,
        activeWalkthrough: wasActiveWalkthrough,
        viewportBefore,
      } = fromHistory

      const nextCtx = {
        ...mergeXYNodesEdges(context, eventWithXYData),
        dynamicViewVariant: fromHistory.dynamicViewVariant
          ?? (eventWithXYData.view._type === 'dynamic' ? eventWithXYData.view.variant : undefined)
          ?? context.dynamicViewVariant,
        elementViewVariant: 'diagram',
        viewportChangedManually: viewportBefore?.wasChangedManually ?? fromHistory.viewportChangedManually,
        viewport: viewportBefore?.value ?? fromHistory.viewport,
        viewportBefore: null,
        collapsedSequenceFlows,
      } satisfies Partial<typeof context>

      // Back or forward in the history: through the element of the view left, or of the view shown,
      // or another both show; with nothing shared, a crossfade
      if (
        !diveThrough(viewOf(context.view), nextCtx.viewport)
        && !diveThrough(viewOf(eventWithXYData.view), nextCtx.viewport)
        && !diveThrough(sharedAnchor(), nextCtx.viewport)
        && !crossfade(nextCtx.viewport)
      ) {
        moveTowardsNextViewport(nextCtx.viewport)
      }
      enqueue.assign(nextCtx)

      if (wasFocused) {
        enqueue.raise(
          { type: 'focus.node', nodeId: wasFocused, returnTo: nextCtx.viewport },
          { delay: Math.max(150, diveDelay), id: AFTER_NAVIGATION },
        )
        return
      }

      if (wasActiveWalkthrough) {
        enqueue.raise(
          { type: 'walkthrough.start', stepId: wasActiveWalkthrough, returnTo: nextCtx.viewport },
          { delay: Math.max(150, diveDelay), id: AFTER_NAVIGATION },
        )
        return
      }
      return
    }

    const nextBounds = viewBounds(context, eventWithXYData.view)
    const nextViewport = isFittedByWidth(context, eventWithXYData.view)
      ? calcViewportForWidth(context, nextBounds)
      : calcViewportForBounds(context, nextBounds)

    const { fromNode, toNode } = findCorrespondingNode(context, eventWithXYData)
    // Through the node clicked
    if (fromNode && diveThrough(nodeRef(fromNode), nextViewport)) {
      // the camera goes through it
    } else if (!fromNode && diveThrough(sharedAnchor(), nextViewport)) {
      // no node clicked (views browser, search, a link): through an element both views show
    } else if (!fromNode && crossfade(nextViewport)) {
      // nothing shared: the views do not move
    } else if (fromNode && toNode) {
      const elFrom = xyflow.getInternalNode(fromNode.id)!
      const fromPoint = xyflow.flowToScreenPosition({
        x: elFrom.internals.positionAbsolute.x,
        y: elFrom.internals.positionAbsolute.y,
      })
      const toPoint = xyflow.flowToScreenPosition({
        x: toNode.data.x,
        y: toNode.data.y,
      })

      context.xystore.getState().panBy({
        x: Math.round(fromPoint.x - toPoint.x),
        y: Math.round(fromPoint.y - toPoint.y),
      }).catch((err) => {
        console.error('Error during xyflow.panBy', { err })
      })

      enqueue(raiseSetViewport({
        delay: 100,
        viewport: nextViewport,
      }))
    } else {
      const zoom = calcZoomTowardsNextViewport(nextViewport)

      if (zoom !== nextViewport.zoom) {
        const { width, height } = context.xystore.getState()
        const nextCenter = BBox.center(nextBounds)
        const paddings = parsePaddings(context.fitViewPadding, width, height)
        // Center next bounds in the viewport
        xyflow.setViewport({
          x: roundDpr(
            (width - paddings.x) / 2
              - nextCenter.x * zoom
              + paddings.left,
          ),
          y: roundDpr(
            (height - paddings.y) / 2
              - nextCenter.y * zoom
              + paddings.top,
          ),
          zoom,
        })
        enqueue(raiseSetViewport({
          delay: 100,
          viewport: nextViewport,
        }))
      } else {
        xyflow.setViewport(nextViewport, { duration: 0 })
      }
    }

    const updatedHistory = currentIndex < history.length - 1 ? history.slice(0, currentIndex + 1) : [...history]
    if (updatedHistory.length > 20) {
      updatedHistory.shift()
    }
    updatedHistory.push({
      viewId: event.view.id,
      viewport: { ...nextViewport },
      viewportChangedManually: false,
    })

    // Check if we need to focus on a specific element after navigation (from search)
    const navigation = context.lastOnNavigate
    const nodeToFocus = navigation?.toView === event.view.id
      ? findNodeToFocus(eventWithXYData.xynodes, navigation)
      : null

    enqueue.assign({
      ...mergeXYNodesEdges(context, eventWithXYData),
      viewportChangedManually: false,
      lastOnNavigate: null,
      dynamicViewVariant: eventWithXYData.view._type === 'dynamic'
        ? eventWithXYData.view.variant
        : context.dynamicViewVariant,
      elementViewVariant: 'diagram',
      navigationHistory: {
        currentIndex: updatedHistory.length - 1,
        history: updatedHistory,
      },
      collapsedSequenceFlows,
    })

    if (nodeToFocus) {
      // Focus on the searched element with auto-unfocus enabled
      // (the camera may be on its way to the view by then: the viewport to return to is known only here)
      enqueue.raise(
        { type: 'focus.node', nodeId: nodeToFocus.id as NodeId, autoUnfocus: true, returnTo: nextViewport },
        { delay: Math.max(250, diveDelay), id: AFTER_NAVIGATION },
      )
    }
  })

/**
 * State for handling navigation to a different view.
 * Closes overlays and search, stops sync layout and fit diagram actions,
 * then processes the view update and transitions back to idle state.
 */
export const navigating = machine.createStateConfig({
  id: targetState.navigating.slice(1),
  always: [
    {
      guard: 'enabled: ExperimentalViewTransitions',
      ...to.idle,
      actions: [
        cancelFitDiagram(),
        handleBrowserForwardBackward(),
        updateView({ viewTransitions: true }),
      ],
    },
    {
      ...to.idle,
      actions: [
        cancelFitDiagram(),
        handleBrowserForwardBackward(),
        updateView({ viewTransitions: false }),
      ],
    },
  ],
})

/**
 * A node drawn as a container of others
 */
function isCompound(node: Types.Node): boolean {
  return node.type === 'compound-element' || node.type === 'compound-deployment'
}
