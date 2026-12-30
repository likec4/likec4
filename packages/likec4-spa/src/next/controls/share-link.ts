import { useCallbackRef } from '@likec4/diagram'
import { useRouter } from '@tanstack/react-router'
import { useHashHistory } from 'likec4:app-config'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useShellActor, useTab } from '../state/ctx'
import { captureSharedTab, encodeSharedTab } from '../state/shared-tab'

/**
 * Makes a link to the tab as it is on the screen now (see `SharedTab`)
 */
export function useShareLink(): () => string {
  const router = useRouter()
  const shell = useShellActor()
  const tab = useTab()
  const { $diffState } = useLikeC4ProjectContext()
  return useCallbackRef(() => {
    const snapshot = tab.getSnapshot()
    const { projectId, view } = snapshot.context
    const shared = captureSharedTab({
      tab: snapshot,
      dock: shell.getSnapshot().context.dock,
      diff: $diffState.get(),
    })
    const { publicHref } = router.buildLocation({
      to: '/project/$projectId/next/$viewId/share/',
      params: { projectId, viewId: view.id },
    })
    // not by the router: it would escape the text, which is safe in a URL as it is
    const href = `${publicHref}?state=${encodeSharedTab(shared)}`
    return new URL(useHashHistory ? `#${href}` : href, window.location.href).href
  })
}
