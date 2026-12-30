import type { Types } from '../types'
import {
  invariant,
  nonNullable,
} from '@likec4/core'
import {
  type DynamicViewFlow,
  type Predicate,
  dynamicViewFlow,
  flowAncestors,
  flowHelpers,
  isDynamicView,
  isStepPath,
  parentFlow,
} from '@likec4/core/types'
import { clamp, find, firstBy, isNumber, map } from 'remeda'
import { assertEvent, enqueueActions } from 'xstate'
import { assign, raise } from 'xstate/actions'
import { Base } from '../../base'
import { roundDpr } from '../../utils'
import {
  assignLastClickedNode,
  assignViewportBefore,
  cancelEditing,
  cancelFitDiagram,
  collapseOrExpandSequenceFlow,
  emitEdgeClick,
  emitPaneDblClick,
  fitFocusedBounds,
  resetLastClickedNode,
  resetSelection,
  returnViewportBefore,
  startHotKeyActor,
  stopHotKeyActor,
  updateView,
} from './machine.actions'
import { type Context, isCanvasDetach, machine, targetState, to } from './machine.setup'
import { WalkthroughPanelWidthPersistence } from './persistence'

const byId = (id: string) => <E extends Types.AnyEdge>(e: E): e is E & { data: { stepnum: number } } =>
  e.data.id === id && isNumber(e.data.stepnum)

/**
 * Width of the outline panel resized by the user.
 * No fixed upper limit, only the share of the canvas the panel is allowed to cover (its CSS `maxWidth`).
 */
const resizedOutlinePanelWidth = (width: number, { xystore }: Pick<Context, 'xystore'>) =>
  roundDpr(Math.min(Math.max(width, 240), xystore.getState().width * 0.85))

/**
 * Width the outline docked over the canvas takes, kept clear when fitting the active step.
 * Zero when the host renders the outline outside the canvas.
 */
const outlinePanelWidth = (
  { activeWalkthrough, walkthroughPanelWidth, xystore, features }: Pick<
    Context,
    'activeWalkthrough' | 'walkthroughPanelWidth' | 'xystore' | 'features'
  >,
) => {
  if (activeWalkthrough) {
    return activeWalkthrough.outlinePanelWidth
  }
  if (!features.enableWalkthroughOutline) {
    return 0
  }
  // Width picked in a previous walkthrough, clamped to the current canvas
  if (walkthroughPanelWidth !== null) {
    return resizedOutlinePanelWidth(walkthroughPanelWidth, { xystore })
  }
  const { width } = xystore.getState()
  return clamp(roundDpr(width * 0.3), {
    min: 240,
    max: 800,
  })
}

const guardContext = (context: Context) => {
  const { activeWalkthrough, view } = context
  invariant(isDynamicView(view), 'View must be a dynamic view')
  invariant(activeWalkthrough, 'Active walkthrough must not be null')
  return { activeWalkthrough, view }
}

/**
 * Creates a predicate that checks if a step is collapsed based on the current state
 */
const isCollapsed = (context: Context) => (step: DynamicViewFlow.AnyStep): boolean => {
  const path = flowHelpers.extractPath(step)
  return context.collapsedSequenceFlows[path] ?? false
}

const updateActiveWalkthroughState = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    const { activeWalkthrough } = context
    if (!activeWalkthrough) {
      console.warn('Active walkthrough is null')
      enqueue.raise({ type: 'walkthrough.end' })
      return
    }
    const { stepId, activeFlow } = activeWalkthrough
    const step = context.xyedges.find(byId(stepId))
    if (!step) {
      console.warn('Invalid walkthrough stepId:', stepId)
      enqueue.raise({ type: 'walkthrough.end' })
      return
    }
    invariant(isDynamicView(context.view))
    let processedSteps
    if (context.dynamicViewVariant == 'sequence') {
      const flow = dynamicViewFlow(context.view)
      processedSteps = new Set(flow.stepPathsBefore(stepId))
    } else {
      processedSteps = new Set()
    }

    const parentActiveFlow = activeFlow ? parentFlow(activeFlow) : null

    enqueue.assign({
      xyedges: context.xyedges.map(edge => {
        if (edge.data.id === step.data.id) {
          return Base.setData(edge, {
            active: true,
            state: 'active',
            dimmed: false,
          })
        }
        if (processedSteps.has(edge.data.id)) {
          return Base.setData(edge, {
            active: false,
            state: 'processed',
            dimmed: true,
          })
        }
        if (isNumber(edge.data.stepnum) && edge.data.stepnum <= step.data.stepnum) {
          return Base.setData(edge, {
            active: false,
            state: 'skipped',
            dimmed: true,
          })
        }
        return Base.setData(edge, {
          active: false,
          state: 'pending',
          dimmed: true,
        })
      }),
      xynodes: context.xynodes.map(node => {
        const dimmed = step.source !== node.id && step.target !== node.id
        if (node.type === 'seq-subflow' && activeFlow) {
          switch (true) {
            // Do not dim try/alt blocks that are parents of the active flow
            case node.data.flowId == parentActiveFlow && (
              node.data.flowType === 'try'
              || node.data.flowType === 'alt'
            ):
            // Do not dim the active flow itself
            case node.data.flowId == activeFlow: {
              return Base.setDimmed(node, false)
            }
            default: {
              return Base.setDimmed(node, true)
            }
          }
        }
        return Base.setDimmed(node, dimmed)
      }),
    })
    enqueue(resetSelection())
  })

const clearWalkthroughState = () =>
  machine.assign(({ context }) => {
    return ({
      activeWalkthrough: null,
      xynodes: map(
        context.xynodes,
        Base.setDimmed(false),
      ),
      xyedges: map(
        context.xyedges,
        Base.setData({
          state: null,
          dimmed: false,
          active: false,
        }),
      ),
    })
  })

const checkIfActiveStepCollapsed = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    const { activeWalkthrough, view } = guardContext(context)
    const checkIsCollapsed = isCollapsed(context)
    const someIsCollapsed = find(
      flowAncestors(activeWalkthrough.stepId),
      checkIsCollapsed,
    )
    // If subflow is not collapsed, do nothing
    if (!someIsCollapsed) {
      return
    }
    const flow = dynamicViewFlow(view)
    const { prev, next } = flow.prevAndNext(
      activeWalkthrough.stepId,
      checkIsCollapsed, // Skip collapsed steps
    )
    const goToStep = prev ?? next
    if (!goToStep) {
      // Dont cry
      return
    }
    enqueue.raise({
      type: 'walkthrough.step',
      stepId: goToStep,
    })
  })

const emitWalkthroughStarted = () =>
  machine.emit(({ context }) => {
    const edge = nonNullable(
      context.xyedges.find(x => x.data.id === context.activeWalkthrough?.stepId),
      'Walkthrough step not found',
    )
    return {
      type: 'walkthroughStarted',
      edge,
    }
  })

// Emit actions that don't depend on other actions
const emitWalkthroughStopped = () =>
  machine.emit(() => ({
    type: 'walkthroughStopped',
  }))

const emitWalkthroughStep = () =>
  machine.emit(({ context }) => {
    const stepId = nonNullable(context.activeWalkthrough?.stepId)
    const edge = nonNullable(
      context.xyedges.find(x => x.data.id === stepId),
      `Walkthrough step edge ${stepId} not found`,
    )
    return {
      type: 'walkthroughStep',
      edge,
      stepId,
    }
  })

/**
 * A dynamic view walkthrough: one step active at a time, the outline beside it.
 *
 * The session (active step, the viewport to return to, the `walkthroughStarted` /
 * `walkthroughStopped` events) starts in `starting` and ends on exit, unless the canvas
 * detaches: then the walkthrough survives in `detached` and comes back to `active`
 * through the history of `ready`. `active` holds what needs the canvas or the document:
 * the step highlight and the hotkeys; its entry runs again on that return.
 */
export const walkthrough = machine.createStateConfig({
  id: targetState.walkthrough.slice(1),
  initial: 'starting',
  states: {
    starting: {
      entry: [
        cancelEditing(),
        cancelFitDiagram(),
        assignViewportBefore(),
        assign(({ context, event }) => {
          assertEvent(event, 'walkthrough.start')
          const stepId = event.stepId
            // or just take first
            ?? firstBy(context.xyedges, (e) => isStepPath(e.data.id))?.data.id

          return {
            activeWalkthrough: isStepPath(stepId)
              ? {
                stepId,
                activeFlow: parentFlow(stepId),
                outlinePanelWidth: outlinePanelWidth(context),
              }
              : null,
          }
        }),
        updateActiveWalkthroughState(),
        fitFocusedBounds(),
        emitWalkthroughStarted(),
      ],
      always: 'active',
    },
    active: {
      entry: [
        // also after a return from `detached`: the edges may have been rebuilt meanwhile
        // (the viewport comes back as it was, no fit here)
        updateActiveWalkthroughState(),
        startHotKeyActor(),
      ],
      exit: [
        stopHotKeyActor(),
        cancelFitDiagram(),
      ],
    },
  },
  exit: enqueueActions(({ event, enqueue }) => {
    if (isCanvasDetach(event)) {
      return
    }
    enqueue(clearWalkthroughState())
    enqueue(resetSelection())
    enqueue(returnViewportBefore())
    enqueue(emitWalkthroughStopped())
  }),
  on: {
    'key.esc': {
      target: targetState.idle,
    },
    'key.arrow.left': {
      actions: raise({ type: 'walkthrough.step', direction: 'prev' }),
    },
    'key.arrow.up': {
      actions: raise({ type: 'walkthrough.step', direction: 'prev' }),
    },
    'key.arrow.right': {
      actions: raise({ type: 'walkthrough.step', direction: 'next' }),
    },
    'key.arrow.down': {
      actions: raise({ type: 'walkthrough.step', direction: 'next' }),
    },
    // Fitting during a walkthrough keeps the active step in view, not the whole diagram:
    // the canvas resizes when the host opens a dock beside it
    'xyflow.fitDiagram': {
      guard: 'enabled: FitView',
      actions: [
        assign({
          viewportChangedManually: false,
        }),
        enqueueActions(({ event, enqueue }) => {
          enqueue(fitFocusedBounds(event.duration !== undefined ? { duration: event.duration } : undefined))
        }),
      ],
    },
    'sequence.flow.*': {
      actions: [
        collapseOrExpandSequenceFlow(),
        resetLastClickedNode(),
        checkIfActiveStepCollapsed(),
      ],
    },
    'walkthrough.resizePanel': {
      actions: [
        assign(({ context, event }) => {
          const activeWalkthrough = nonNullable(
            context.activeWalkthrough,
            'walkthrough.resizePanel: activeWalkthrough is null',
          )
          const outlinePanelWidth = resizedOutlinePanelWidth(event.width, context)
          return {
            activeWalkthrough: {
              ...activeWalkthrough,
              outlinePanelWidth,
            },
            walkthroughPanelWidth: outlinePanelWidth,
          }
        }),
        ({ context }) => {
          if (context.walkthroughPanelWidth !== null) {
            WalkthroughPanelWidthPersistence.write(context.walkthroughPanelWidth)
          }
        },
        // Keep the active step next to the panel while it is being dragged
        fitFocusedBounds({ duration: 0 }),
      ],
    },
    'walkthrough.step': {
      actions: [
        enqueueActions(({ enqueue, context, event }) => {
          let predicate: Predicate<Types.AnyEdge>
          const activeWalkthrough = nonNullable(
            context.activeWalkthrough,
            'walkthrough.step: activeWalkthrough is null',
          )
          if (event.direction) {
            invariant(isDynamicView(context.view))
            const { stepId } = activeWalkthrough
            const flow = dynamicViewFlow(context.view)
            const prevNext = flow.prevAndNext(stepId, isCollapsed(context))
            predicate = (edge) => edge.data.id === prevNext[event.direction]
          } else {
            predicate = (edge) => edge.data.id === event.stepId
          }
          const nextStepId = context.xyedges.find(predicate)?.data.id
          if (!isStepPath(nextStepId) || activeWalkthrough.stepId === nextStepId) {
            return
          }
          enqueue.assign({
            activeWalkthrough: {
              ...activeWalkthrough,
              stepId: nextStepId,
              activeFlow: parentFlow(nextStepId),
            },
          })
          enqueue(updateActiveWalkthroughState())
          enqueue(fitFocusedBounds())
          enqueue(emitWalkthroughStep())
        }),
      ],
    },
    'xyflow.edgeClick': [
      {
        guard: 'click: active walkthrough step',
        actions: [
          fitFocusedBounds(),
          resetLastClickedNode(),
          emitEdgeClick(),
        ],
      },
      {
        actions: [
          assign(({ event, context }) => {
            invariant(!!context.activeWalkthrough)
            const stepId = event.edge.data.id
            invariant(isStepPath(stepId), `Expected step edge, but got "${stepId}"`)
            return {
              activeWalkthrough: {
                ...context.activeWalkthrough,
                stepId,
                activeFlow: parentFlow(stepId),
              },
            }
          }),
          resetLastClickedNode(),
          updateActiveWalkthroughState(),
          fitFocusedBounds({ duration: 600 }),
          emitEdgeClick(),
          emitWalkthroughStep(),
        ],
      },
    ],
    'xyflow.edgeDoubleClick': {},
    'xyflow.nodeClick': {
      guard: 'click: node.type = seq-subflow',
      actions: [
        enqueueActions(({ enqueue, event: { node }, context }) => {
          invariant(node.type === 'seq-subflow')
          if (node.data.collapsed) {
            enqueue.raise({
              type: 'sequence.flow.expand',
              flowId: node.data.flowId,
            })
            return
          }
          invariant(isDynamicView(context.view))
          const flow = dynamicViewFlow(context.view)
          const nextStepId = flow.firstStep(node.data.flowId) ?? flow.firstStep()
          if (nextStepId !== context.activeWalkthrough?.stepId) {
            enqueue.raise({
              type: 'walkthrough.step',
              stepId: nextStepId,
            })
            return
          }
          if (context.lastClickedNode?.id === node.id && context.lastClickedNode.clicks > 2) {
            enqueue.raise({
              type: 'walkthrough.end',
            })
          }
        }),
        assignLastClickedNode(),
      ],
    },
    'notations.unhighlight': {
      actions: updateActiveWalkthroughState(),
    },
    'tag.unhighlight': {
      actions: updateActiveWalkthroughState(),
    },
    'update.view': {
      guard: 'is same view',
      actions: [
        updateView(),
        updateActiveWalkthroughState(),
      ],
    },
    'walkthrough.end': {
      ...to.idle,
    },
    'xyflow.paneDblClick': {
      actions: [
        resetLastClickedNode(),
        emitPaneDblClick(),
      ],
      ...to.idle,
    },
  },
})
