import { LikeC4Diagram } from '@likec4/diagram'
import { useCallbackRef } from '@mantine/hooks'
import { useNavigate } from '@tanstack/react-router'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useViewContext } from '../../hooks'
import { selectFitPadding, useDockShell, useDockShellActions } from './store'

/**
 * The diagram under the shell grid, fitted into the free center
 */
export function ShellDiagram() {
  const navigate = useNavigate()
  const { $model } = useLikeC4ProjectContext()
  const { view, projectId, setLayoutType } = useViewContext()
  const padding = useDockShell(selectFitPadding)
  const trigger = useDockShellActions()

  const onNavigateTo = useCallbackRef((target: string) => {
    const next = $model.get().findView(target)
    if (!next) {
      return
    }
    trigger.closeInspector()
    void navigate({
      to: '/project/$projectId/next/$viewId/',
      params: { projectId, viewId: next.id },
      search: true,
      viewTransition: false,
    })
  })

  if (!view) {
    return null
  }

  return (
    <LikeC4Diagram
      view={view}
      projectId={projectId}
      zoomable
      pannable
      controls={false}
      fitViewPadding={{
        top: `${padding.top}px`,
        right: `${padding.right}px`,
        bottom: `${padding.bottom}px`,
        left: `${padding.left}px`,
      }}
      enableSearch
      enableFocusMode
      enableDynamicViewWalkthrough
      enableRelationshipDetails
      enableRelationshipBrowser
      enableElementTags
      nodesSelectable
      onNavigateTo={onNavigateTo}
      onLayoutTypeChange={setLayoutType}
      onNodeClick={(node) => trigger.select({ fqn: node.modelRef ?? null })}
      onCanvasClick={() => trigger.closeInspector()}
    />
  )
}
