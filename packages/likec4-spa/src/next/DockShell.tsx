import type { ProjectId } from '@likec4/core'
import type { LoadedViewContext } from '../hooks'
import type { ShellSnapshot } from './state/shell.machine'
import { styled } from '@likec4/styles/jsx'
import { useSelector } from '@xstate/react'
import { type PropsWithChildren, useCallback } from 'react'
import { type Snapshot, createEmptyActor } from 'xstate'
import { CompareModelProvider } from '../components/model-diff/CompareModelProvider'
import { ShellDiagram } from './layout/ShellDiagram'
import { ShellLayout } from './layout/ShellLayout'
import { ShellActorContext, TabActorContext, useShellSelector } from './state/ctx'
import { useShell } from './state/useShell'

const matchesActive = (s: ShellSnapshot) => s.matches('active')

/**
 * The docking shell on the view of the URL, loaded
 */
export function DockShell({ viewctx, tabId }: { viewctx: LoadedViewContext; tabId: string }) {
  const shell = useShell(viewctx, tabId)

  const isActive = useSelector(shell, matchesActive)

  if (!isActive) {
    return null
  }

  return (
    <ShellActorContext value={shell}>
      <styled.div data-likec4-vignette position="relative" width="full" height="full" overflow="hidden">
        <ActiveTab viewctx={viewctx} tabId={tabId}>
          <CompareModelProvider compareView={viewctx.compareView}>
            <ShellDiagram>
              <ShellLayout />
            </ShellDiagram>
          </CompareModelProvider>
        </ActiveTab>
      </styled.div>
    </ShellActorContext>
  )
}

const dummmy = createEmptyActor()

const selectProject = (s: Snapshot<unknown> & { context?: { projectId?: ProjectId } }) => {
  return s.context?.projectId ?? null
}

/**
 * Renders the children once the shell shows a tab (`active`), with that tab in `TabActorContext`.
 * When the URL asks for another tab, the shown one stays until the shell switches.
 */
function ActiveTab(
  { children, viewctx: { projectId }, tabId }: PropsWithChildren<{ viewctx: LoadedViewContext; tabId: string }>,
) {
  const tabActor = useShellSelector(
    useCallback(s => {
      return s.context.tabs.find(t => t.id === tabId)?.actor ?? null
    }, [tabId]),
    Object.is,
  )
  const tabActorProject = useSelector(
    tabActor ?? dummmy,
    selectProject,
  )
  if (!tabActor || tabActorProject !== projectId) {
    return null
  }
  return <TabActorContext value={tabActor}>{children}</TabActorContext>
}
