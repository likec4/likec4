import type { BBox, ProjectId } from '@likec4/core'
import type { LayoutedProjectsView } from '@likec4/core/compute-view'
import type { ProjectsOverviewExports } from 'likec4:projects-overview'
import type { ProjectsMapTypes, ProjectsMapXYFlowInstance } from './types'
import { type ViewPadding, MinZoom, useCallbackRef } from '@likec4/diagram'
import {
  FramerMotionConfig,
  LikeC4Styles,
  ReactFlowProvider,
  RootContainer,
  useReactFlow,
  useReactFlowStoreApi,
} from '@likec4/diagram/custom'
import { getViewportForBounds } from '@xyflow/react'
import { LayoutGroup } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { defaultMapExports } from './exports'
import { MapDispatchProvider } from './MapContext'
import { playNavigateAnimation } from './navigate'
import { ProjectsMapControls } from './panel/ProjectsMapControls'
import { ProjectsMapViewportPersistence } from './persistence'
import { ProjectsMapCanvas } from './ProjectsMapCanvas'
import { type MapAction, type MapEffect, createMapState, transition } from './state'

/** Views above this area reduce shadows, blend modes and animations. Same threshold as the diagram. */
const LARGE_VIEW_AREA = 16_000_000

/** Room for the side panel on the right, so the fitted content stays visible */
const FitViewPadding: ViewPadding = {
  top: '50px',
  bottom: '32px',
  left: '32px',
  right: '340px',
}

export interface ProjectsMapProps {
  view: LayoutedProjectsView
  /** Export formats offered by the host app. Image export is always offered. */
  exports?: ProjectsOverviewExports | undefined
  /** Called when the reader opens a project */
  onNavigateToProject?: ((projectId: ProjectId) => void) | undefined
}

/**
 * Interactive map of projects: frames, edge bundles, search and export.
 * Renders inside the workspace overview page.
 */
export function ProjectsMap({ view, exports = defaultMapExports, onNavigateToProject }: ProjectsMapProps) {
  const id = `likec4-projects-map-${useId().replace(/:/g, '')}`
  const reduceGraphics = view.bounds.width * view.bounds.height > LARGE_VIEW_AREA

  return (
    <FramerMotionConfig reducedMotion={reduceGraphics ? 'always' : undefined}>
      <LikeC4Styles rootSelector={`#${id}`} />
      <RootContainer id={id} reduceGraphics={reduceGraphics}>
        <ReactFlowProvider>
          <ProjectsMapContent
            view={view}
            exports={exports}
            onNavigateToProject={onNavigateToProject}
          />
        </ReactFlowProvider>
      </RootContainer>
    </FramerMotionConfig>
  )
}

interface ProjectsMapContentProps {
  view: LayoutedProjectsView
  exports: ProjectsOverviewExports
  onNavigateToProject: ProjectsMapProps['onNavigateToProject']
}

function ProjectsMapContent({ view, exports, onNavigateToProject }: ProjectsMapContentProps) {
  const layoutId = useId()
  const xyflow = useReactFlow<ProjectsMapTypes.Node, ProjectsMapTypes.Edge>()
  const xystore = useReactFlowStoreApi<ProjectsMapTypes.Node, ProjectsMapTypes.Edge>()
  const [state, setState] = useState(() => createMapState(view))
  const stateRef = useRef(state)
  const [initialized, setInitialized] = useState(false)
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const notifyNavigate = useCallbackRef((projectId: ProjectId) => {
    if (mounted.current) {
      onNavigateToProject?.(projectId)
    }
  })

  const fitViewport = (bounds: BBox, duration: number) => {
    const { width, height, panZoom, transform } = xystore.getState()
    const maxZoom = Math.max(1, transform[2])
    const viewport = getViewportForBounds(bounds, width, height, MinZoom, maxZoom, FitViewPadding)
    viewport.x = Math.round(viewport.x)
    viewport.y = Math.round(viewport.y)
    const animationProps = duration > 0 ? { duration, interpolate: 'smooth' as const } : undefined
    panZoom?.setViewport(viewport, animationProps).catch((err) => {
      console.error('Error during fit of the projects map', { err })
    })
    ProjectsMapViewportPersistence.write(null)
  }

  const navigateViewport = (effect: Extract<MapEffect, { type: 'navigate' }>) => {
    const { width, domNode } = xystore.getState()
    const viewport = xyflow.getViewport()
    ProjectsMapViewportPersistence.write(viewport)
    if (!domNode) {
      notifyNavigate(effect.projectId)
      return
    }
    playNavigateAnimation({
      container: domNode,
      viewport,
      containerWidth: width,
      nodeId: effect.nodeId,
      target: effect.target,
    }).then(() => notifyNavigate(effect.projectId))
  }

  const runEffect = (effect: MapEffect) => {
    switch (effect.type) {
      case 'fit':
        fitViewport(effect.bounds, effect.duration)
        break
      case 'navigate':
        navigateViewport(effect)
        break
    }
  }

  const dispatch = useCallbackRef((action: MapAction) => {
    const result = transition(stateRef.current, action)
    stateRef.current = result.state
    setState(result.state)
    result.effects.forEach(runEffect)
  })

  useEffect(() => {
    if (view !== stateRef.current.view) {
      dispatch({ type: 'view.update', view })
    }
  }, [view, dispatch])

  const onInit = useCallbackRef((instance: ProjectsMapXYFlowInstance) => {
    const saved = ProjectsMapViewportPersistence.read()
    if (saved) {
      instance.setViewport(saved, { duration: 0 })
    } else {
      dispatch({ type: 'fit', duration: 0 })
    }
    setInitialized(true)
  })

  return (
    <MapDispatchProvider value={dispatch}>
      <LayoutGroup id={layoutId} inherit={false}>
        <ProjectsMapCanvas
          nodes={state.xynodes}
          edges={state.xyedges}
          bundles={state.bundles}
          highlight={state.filter.highlight}
          initialized={initialized}
          onInit={onInit}
        />
      </LayoutGroup>
      <ProjectsMapControls
        exports={exports}
        legend={view.legend}
        filter={state.filter}
        bundles={state.bundles}
        nodes={state.xynodes}
        edges={state.xyedges}
      />
    </MapDispatchProvider>
  )
}
