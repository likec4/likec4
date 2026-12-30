import type {
  DiagramView,
  XYPoint,
} from '@likec4/core/types'
import type { Viewport } from '@xyflow/react'
// oxlint-disable triple-slash-reference
// oxlint-disable no-floating-promises
import {
  BBox,
  isNonEmptyArray,
} from '@likec4/core'
import {
  getNodesBounds,
  getViewportForBounds,
} from '@xyflow/react'
import {
  assertEvent,
} from 'xstate'
import { roundDpr } from '../../utils'
import { calcEdgeBounds } from '../../utils/view-bounds'
import { type Context, isActiveWalkthrough, machine } from './machine.setup'
import {
  activeStepBounds,
  calcViewportForWidth,
  focusedBounds,
  getEdgeBounds,
  isFittedByWidth,
  viewBounds,
} from './utils'

const calcMaxZoom = (context: Context, transform: [number, number, number] = [0, 0, 1]) => {
  const [, , zoom] = transform
  if (isActiveWalkthrough(context) && context.dynamicViewVariant === 'sequence') {
    return Math.max(zoom, 1.3)
  }
  return Math.max(zoom, 1)
}

export const setViewport = (params?: { viewport: Viewport; duration?: number }) =>
  machine.createAction(({ context, event }) => {
    let viewport: Viewport, duration: number | undefined
    if (params) {
      viewport = params.viewport
      duration = params.duration
    } else {
      assertEvent(event, 'xyflow.setViewport')
      viewport = event.viewport
      duration = event.duration
    }
    duration = duration ?? 450
    const { panZoom } = context.xystore.getState()
    const animationProps = duration > 0 ? { duration, interpolate: 'smooth' as const } : undefined

    panZoom?.setViewport({
      x: Math.round(viewport.x),
      y: Math.round(viewport.y),
      zoom: viewport.zoom,
    }, animationProps).catch((err) => {
      console.error('Error during setViewport', { err })
    })
  })

/**
 * Keeps the current viewport of the canvas in the context, to put it back on another canvas
 */
export const rememberViewport = () =>
  machine.assign(({ context }) => {
    const [x, y, zoom] = context.xystore.getState().transform
    return {
      viewport: { x, y, zoom },
    }
  })

/**
 * Puts the viewport kept by {@link rememberViewport} on a canvas that attached again, without animation:
 * the view comes back exactly as it was left, fitted or moved by the user
 */
export const restoreViewport = () =>
  machine.enqueueActions(({ context, enqueue }) => {
    enqueue(setViewport({ viewport: context.viewport, duration: 0 }))
  })

export const setViewportCenter = (params?: { x: number; y: number }) =>
  machine.createAction(({ context, event }) => {
    let center: XYPoint
    if (params) {
      center = params
    } else if (event.type === 'update.view') {
      center = BBox.center(viewBounds(context, event.view))
    } else {
      center = BBox.center(viewBounds(context))
    }
    const zoom = context.xyflow.getZoom()
    context.xyflow.setCenter(
      Math.round(center.x),
      Math.round(center.y),
      { zoom },
    ).catch((err) => {
      console.error('Error during setViewportCenter', { err })
    })
  })

export const centerOnNodeOrEdge = () =>
  machine.raise(({ context, event }) => {
    assertEvent(event, 'xyflow.centerViewport')
    const xystate = context.xystore.getState()
    if ('edgeId' in event) {
      const edge = xystate.edgeLookup.get(event.edgeId)
      if (!edge) {
        return { type: 'noop' } as never
      }
      let bounds = calcEdgeBounds({
        points: edge.data.points,
        controlPoints: edge.data.controlPoints && isNonEmptyArray(edge.data.controlPoints)
          ? edge.data.controlPoints
          : null,
        labelBBox: edge.data.labelBBox ?? null,
      })
      const edgeBounds = getEdgeBounds(edge, xystate)
      if (edgeBounds) {
        bounds = BBox.merge(bounds, edgeBounds)
      }

      return {
        type: 'xyflow.fitDiagram',
        bounds,
      }
    }

    const node = xystate.nodeLookup.get(event.nodeId)
    if (!node) {
      return { type: 'noop' } as never
    }
    const bounds = getNodesBounds([node], xystate)
    return {
      type: 'xyflow.fitDiagram',
      bounds,
    }
  })

/**
 * The viewport that fits the bounds in the canvas
 */
export function viewportToFitBounds(context: Context, bounds: BBox, zoom?: number): Viewport {
  let { width, height, transform } = context.xystore.getState()
  let left = undefined

  // Keep the active step clear of the step outline.
  // The outline is capped at 85% of the canvas (maxWidth in SequenceOutlinePanel),
  // so the stored width may be wider than the panel after the canvas shrinks.
  if (isActiveWalkthrough(context)) {
    left = Math.min(context.activeWalkthrough.outlinePanelWidth, roundDpr(width * 0.85))
    width -= left
  }

  const minZoom = zoom ?? context.minZoom
  const maxZoom = zoom ?? calcMaxZoom(context, transform)
  const viewport = getViewportForBounds(
    bounds,
    width,
    height,
    minZoom,
    maxZoom,
    context.fitViewPadding,
  )
  viewport.x = Math.round(viewport.x)
  viewport.y = Math.round(viewport.y)
  if (left !== undefined) {
    viewport.x += left
  }
  return viewport
}

function fitBoundsInViewport(context: Context, bounds: BBox, duration: number, zoom?: number) {
  moveToFit(context, viewportToFitBounds(context, bounds, zoom), duration)
}

function moveToFit(context: Context, viewport: Viewport, duration: number) {
  const { panZoom } = context.xystore.getState()
  const animationProps = duration > 0 ? { duration, interpolate: 'smooth' as const } : undefined

  panZoom?.setViewport(viewport, animationProps).catch((err) => {
    console.error('Error during fitDiagram panZoom setViewport', { err })
  })
}

export const fitDiagram = (params?: { duration?: number; bounds?: BBox; zoom?: number | undefined }) =>
  machine.createAction(({ context, event }) => {
    let bounds: BBox | undefined, duration: number | undefined, zoom: number | undefined
    if (params) {
      bounds = params.bounds
      duration = params.duration
      zoom = params.zoom
    } else if (event.type === 'xyflow.fitDiagram') {
      bounds = event.bounds
      duration = event.duration
    }
    // Default values
    duration ??= 450
    // The whole view, unless the walkthrough outline takes a part of the canvas
    if (
      !bounds && zoom === undefined
      && !isActiveWalkthrough(context) && isFittedByWidth(context)
    ) {
      moveToFit(context, calcViewportForWidth(context, viewBounds(context)), duration)
      return
    }
    bounds ??= viewBounds(context)
    fitBoundsInViewport(context, bounds, duration, zoom)
  })

export const fitFocusedBounds = (params?: { duration?: number }) =>
  machine.createAction(({ context }) => {
    const isActiveWalkthrough = !!context.activeWalkthrough
    let { bounds, duration = 450 } = isActiveWalkthrough
      ? activeStepBounds({ context })
      : focusedBounds({ context })

    // Priority from params
    duration = params?.duration ?? duration
    fitBoundsInViewport(context, bounds, duration)
  })

const DEFAULT_DELAY = 30
export const raiseSetViewport = (params: { delay?: number; duration?: number; viewport: Viewport }) => {
  const { delay = DEFAULT_DELAY, ...rest } = params ?? {}
  return machine.raise(
    {
      type: 'xyflow.setViewport',
      ...rest,
    },
    {
      id: 'fitDiagram',
      delay,
    },
  )
}

export const cancelFitDiagram = () => machine.cancel('fitDiagram')

export const raiseFitDiagram = (params?: { delay?: number; duration?: number; bounds?: BBox }) => {
  const { delay = DEFAULT_DELAY, ...rest } = params ?? {}
  return machine.raise(
    {
      type: 'xyflow.fitDiagram',
      ...rest,
    },
    {
      id: 'fitDiagram',
      delay,
    },
  )
}

export const raiseUpdateView = (view?: DiagramView) =>
  machine.raise(({ context }) => ({
    type: 'update.view',
    view: view ?? context.view,
  }), { delay: DEFAULT_DELAY })

/**
 * Keeps the viewport to return to: the one given, or asked for by the event, or the current one
 */
export const assignViewportBefore = (viewport?: Viewport | false) =>
  machine.assign(({ context, event }) => {
    // Assign to indicate that there is no need to restore viewports
    if (viewport === false) {
      return ({
        viewportBefore: null,
      })
    }
    const returnTo = 'returnTo' in event ? event.returnTo : undefined
    return {
      // We can assign
      viewportBefore: {
        wasChangedManually: context.viewportChangedManually,
        value: { ...(viewport ?? returnTo ?? context.viewport) },
      },
    }
  })

export const returnViewportBefore = (params?: { delay?: number; duration?: number }) =>
  machine.enqueueActions(({ enqueue, context: { viewportBefore } }) => {
    enqueue(cancelFitDiagram())
    const noDelay = params?.delay === 0
    if (viewportBefore) {
      enqueue.assign({
        viewportChangedManually: viewportBefore.wasChangedManually,
        viewportBefore: null,
      })
      if (noDelay) {
        enqueue(setViewport({ viewport: viewportBefore.value, ...params }))
      } else {
        enqueue(raiseSetViewport({ viewport: viewportBefore.value, ...params }))
      }
    } else {
      if (noDelay) {
        enqueue(fitDiagram({ ...params }))
      } else {
        enqueue(raiseFitDiagram({ ...params }))
      }
    }
  })
