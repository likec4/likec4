import type { NodeId } from '@likec4/core/types'
import type { Viewport } from '@xyflow/system'
import { BBox } from '@likec4/core/geometry'
import { invariant } from '@likec4/core/utils'
import { isTruthy } from 'remeda'
import { assertEvent } from 'xstate'
import { enqueueActions } from 'xstate/actions'
import { roundDpr } from '../../utils/roundDpr'
import { parsePaddings } from '../../utils/xyflow'
import { convertToXYFlow } from '../convert-to-xyflow'
import { mergeXYNodesEdges } from './assign'
import {
  cancelFitDiagram,
  raiseSetViewport,
} from './machine.actions'
import { machine, targetState, to } from './machine.setup'
import { type ScreenRect, diveTransition, prefersReducedMotion } from './navigation-dive'
import {
  calcViewportForBounds,
  findCorrespondingNode,
  findNodeByModelFqn,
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

/**
 * State for handling navigation to a different view.
 * Closes overlays and search, stops sync layout and fit diagram actions,
 * then processes the view update and transitions back to idle state.
 */
export const navigating = machine.createStateConfig({
  id: targetState.navigating.slice(1),
  always: {
    ...to.idle,
    actions: [
      cancelFitDiagram(),
      handleBrowserForwardBackward(),
      enqueueActions(({ enqueue, context, event, check }) => {
        assertEvent(event, 'update.view')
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

          // Back out of an element view into its node in the view it came from
          const viewOf = context.view._type === 'element' ? context.view.viewOf : null
          const outOf = viewOf && !isAnotherProject && !prefersReducedMotion()
            ? eventWithXYData.xynodes.find(n => nodeRef(n) === viewOf)
            : null
          const domNode = context.xystore.getState().domNode
          if (outOf && domNode) {
            const v = nextCtx.viewport
            diveTransition({
              domNode,
              direction: 'out',
              rect: {
                x: outOf.data.x * v.zoom + v.x,
                y: outOf.data.y * v.zoom + v.y,
                width: (outOf.width ?? outOf.initialWidth ?? 0) * v.zoom,
                height: (outOf.height ?? outOf.initialHeight ?? 0) * v.zoom,
              },
              target: v,
              setViewport: viewport => void xyflow.setViewport(viewport),
            })
          } else {
            moveTowardsNextViewport(nextCtx.viewport)
          }
          enqueue.assign(nextCtx)

          if (wasFocused) {
            enqueue.raise({ type: 'focus.node', nodeId: wasFocused }, { delay: 150 })
            return
          }

          if (wasActiveWalkthrough) {
            enqueue.raise({ type: 'walkthrough.start', stepId: wasActiveWalkthrough }, { delay: 150 })
            return
          }
          return
        }

        const nextBounds = viewBounds(context, eventWithXYData.view)
        const nextViewport = calcViewportForBounds(
          context,
          nextBounds,
        )

        const { fromNode, toNode } = findCorrespondingNode(context, eventWithXYData)
        const domNode = context.xystore.getState().domNode
        // Into the node clicked: its rectangle on the screen, before the swap
        const diveRect: ScreenRect | null = (() => {
          const fromNodeId = context.lastOnNavigate?.fromNode
          const internal = fromNodeId && !isAnotherProject && !prefersReducedMotion()
            ? xyflow.getInternalNode(fromNodeId)
            : null
          if (!internal) {
            return null
          }
          const { x, y, zoom } = currentViewport
          return {
            x: internal.internals.positionAbsolute.x * zoom + x,
            y: internal.internals.positionAbsolute.y * zoom + y,
            width: (internal.measured.width ?? internal.width ?? 0) * zoom,
            height: (internal.measured.height ?? internal.height ?? 0) * zoom,
          }
        })()
        if (diveRect && domNode) {
          diveTransition({
            domNode,
            direction: 'in',
            rect: diveRect,
            target: nextViewport,
            setViewport: viewport => void xyflow.setViewport(viewport),
          })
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
        const focusOnElement = context.lastOnNavigate?.focusOnElement
        const nodeToFocus = isTruthy(focusOnElement)
          ? findNodeByModelFqn(eventWithXYData.xynodes, focusOnElement)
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
          enqueue.raise({ type: 'focus.node', nodeId: nodeToFocus.id as NodeId, autoUnfocus: true }, { delay: 250 })
        }
      }),
    ],
  },
})
